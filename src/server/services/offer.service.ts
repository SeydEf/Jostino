import {
  OfferPaymentMode,
  OfferStatus,
  Prisma,
  ProductRequestStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  calculateEstimatedProfitRial,
  computeDepositRial,
  tomanToRial,
} from "@/lib/money";
import {
  DomainRuleError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import { calculateOfferMatchScore } from "@/modules/offers/match-score";
import { createOfferSchema } from "@/modules/offers/schemas";
import { serializeOfferForCustomer } from "@/modules/offers/serializer";
import {
  requireOwnerOrPermission,
  requirePermission,
} from "@/server/policies/rbac";
import { recordAuditLog } from "@/server/services/audit.service";

const CUSTOMER_OFFER_SELECT = {
  id: true,
  requestId: true,
  title: true,
  brand: true,
  model: true,
  condition: true,
  authenticityNote: true,
  differenceNote: true,
  warrantyInfo: true,
  matchScore: true,
  isMatchScoreOverridden: true,
  matchScoreBreakdown: true,
  matchScoreNote: true,
  sellingPriceRial: true,
  deliveryFeeRial: true,
  leadTimeDays: true,
  expiresAt: true,
  paymentMode: true,
  depositPercent: true,
  depositAmountRial: true,
  balanceDueDays: true,
  requireFullBeforeShip: true,
  allowedDeliveryMethods: true,
  paymentTermsNote: true,
  deliveryTermsNote: true,
  status: true,
  createdAt: true,
  items: {
    orderBy: { displayOrder: "asc" as const },
    select: {
      id: true,
      name: true,
      brand: true,
      model: true,
      quantity: true,
      unitPriceRial: true,
      specsJson: true,
    },
  },
  attachments: {
    orderBy: { displayOrder: "asc" as const },
    select: {
      id: true,
      caption: true,
      file: {
        select: { id: true, originalName: true, mimeType: true },
      },
    },
  },
} satisfies Prisma.OfferSelect;

export async function createOfferForRequest(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "offers.manage");
  const input = createOfferSchema.parse(rawInput);

  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    include: {
      attributeValues: {
        include: { attribute: true },
      },
    },
  });

  if (!request) {
    throw new NotFoundError("درخواست موردنظر یافت نشد.");
  }

  if (
    (
      [
        ProductRequestStatus.CANCELLED,
        ProductRequestStatus.CLOSED,
        ProductRequestStatus.CONVERTED_TO_ORDER,
        ProductRequestStatus.UNSUCCESSFUL,
      ] as ProductRequestStatus[]
    ).includes(request.status)
  ) {
    throw new DomainRuleError(
      "برای درخواست بسته‌شده یا تبدیل‌شده به سفارش امکان ثبت پیشنهاد جدید نیست.",
    );
  }

  const purchasePriceRial = tomanToRial(input.purchasePriceToman);
  const ancillaryCostsRial = tomanToRial(input.ancillaryCostsToman);
  const sellingPriceRial = tomanToRial(input.sellingPriceToman);
  const deliveryFeeRial = tomanToRial(input.deliveryFeeToman);

  // Server-calculated profit (never trusted from client)
  const estimatedProfitRial = calculateEstimatedProfitRial(
    sellingPriceRial,
    purchasePriceRial,
    ancillaryCostsRial,
  );

  const totalOrderableRial = sellingPriceRial + deliveryFeeRial;
  let depositAmountRial: bigint | null = null;
  let depositPercent: number | null = input.depositPercent ?? null;

  if (input.paymentMode === OfferPaymentMode.DEPOSIT_ALLOWED) {
    if (input.depositAmountToman && input.depositAmountToman > 0) {
      depositAmountRial = tomanToRial(input.depositAmountToman);
      if (depositAmountRial >= totalOrderableRial) {
        throw new ValidationError(
          "مبلغ بیعانه باید کمتر از جمع کل مبلغ فروش و ارسال باشد.",
        );
      }
      if (!depositPercent) {
        depositPercent = Math.max(
          1,
          Math.min(
            99,
            Math.round(
              (Number(depositAmountRial) / Number(totalOrderableRial)) * 100,
            ),
          ),
        );
      }
    } else if (depositPercent) {
      depositAmountRial = computeDepositRial(totalOrderableRial, depositPercent);
    }
  }

  const computedMatch = calculateOfferMatchScore({
    attributes: request.attributeValues.map((av) => ({
      key: av.attribute.key,
      title: av.attribute.title,
      importanceWeight: av.attribute.importanceWeight,
    })),
    attributeMatches: input.attributeMatches,
    budgetMaxRial: request.budgetMaxRial,
    sellingPriceRial,
    preferredDelivery: request.preferredDelivery,
    allowedDeliveryMethods: input.allowedDeliveryMethods,
    deadlineAt: request.deadlineAt,
    leadTimeDays: input.leadTimeDays,
  });

  const isOverridden =
    input.overrideMatchScore !== undefined && input.overrideMatchScore !== null;
  const finalMatchScore = isOverridden
    ? Number(input.overrideMatchScore)
    : computedMatch.score;

  const offerStatus = input.publishImmediately
    ? OfferStatus.SENT
    : OfferStatus.DRAFT;

  const itemsToCreate =
    input.items.length > 0
      ? input.items.map((item, idx) => ({
          name: item.name,
          brand: item.brand ?? null,
          model: item.model ?? null,
          quantity: item.quantity,
          unitPriceRial: tomanToRial(item.unitPriceToman),
          specsJson: item.specsJson
            ? (item.specsJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          displayOrder: idx,
        }))
      : [
          {
            name: input.title,
            brand: input.brand ?? null,
            model: input.model ?? null,
            quantity: request.quantity,
            unitPriceRial:
              sellingPriceRial / BigInt(Math.max(1, request.quantity)),
            specsJson: Prisma.JsonNull,
            displayOrder: 0,
          },
        ];

  const created = await prisma.$transaction(async (tx) => {
    if (input.attachmentFileIds.length > 0) {
      const filesCount = await tx.storedFile.count({
        where: { id: { in: input.attachmentFileIds } },
      });
      if (filesCount !== new Set(input.attachmentFileIds).size) {
        throw new ValidationError("برخی فایل‌های پیوست پیشنهاد یافت نشدند.");
      }
    }

    const offer = await tx.offer.create({
      data: {
        requestId,
        createdById: auth.userId,
        title: input.title,
        brand: input.brand ?? null,
        model: input.model ?? null,
        condition: input.condition,
        authenticityNote: input.authenticityNote ?? null,
        differenceNote: input.differenceNote ?? null,
        warrantyInfo: input.warrantyInfo ?? null,
        matchScore: finalMatchScore,
        isMatchScoreOverridden: isOverridden,
        matchScoreBreakdown:
          computedMatch.breakdown as unknown as Prisma.InputJsonValue,
        matchScoreNote: input.matchScoreNote ?? null,
        purchasePriceRial,
        ancillaryCostsRial,
        estimatedProfitRial,
        sellingPriceRial,
        deliveryFeeRial,
        leadTimeDays: input.leadTimeDays,
        expiresAt: new Date(input.expiresAt),
        paymentMode: input.paymentMode,
        depositPercent,
        depositAmountRial,
        balanceDueDays: input.balanceDueDays ?? null,
        requireFullBeforeShip: input.requireFullBeforeShip,
        allowedDeliveryMethods: input.allowedDeliveryMethods,
        paymentTermsNote: input.paymentTermsNote ?? null,
        deliveryTermsNote: input.deliveryTermsNote ?? null,
        status: offerStatus,
        items: { create: itemsToCreate },
        attachments:
          input.attachmentFileIds.length > 0
            ? {
                create: input.attachmentFileIds.map((fileId, idx) => ({
                  fileId,
                  displayOrder: idx,
                })),
              }
            : undefined,
      },
      include: {
        items: true,
        attachments: { include: { file: true } },
      },
    });

    if (
      offerStatus === OfferStatus.SENT &&
      request.status !== ProductRequestStatus.OFFERED
    ) {
      await tx.productRequest.update({
        where: { id: requestId },
        data: { status: ProductRequestStatus.OFFERED },
      });

      await tx.requestStatusHistory.create({
        data: {
          requestId,
          fromStatus: request.status,
          toStatus: ProductRequestStatus.OFFERED,
          changedById: auth.userId,
          reason: `ارسال پیشنهاد «${offer.title}» برای مشتری`,
        },
      });
    }

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "offer.created",
        entityType: "Offer",
        entityId: offer.id,
        afterJson: {
          requestId,
          status: offer.status,
          sellingPriceRial: offer.sellingPriceRial.toString(),
          matchScore: offer.matchScore,
        },
      },
      tx,
    );

    return offer;
  });

  return created;
}

export async function publishDraftOffer(auth: AuthContext, offerId: string) {
  requirePermission(auth, "offers.manage");
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { request: { select: { id: true, status: true } } },
  });
  if (!offer) throw new NotFoundError("پیشنهاد یافت نشد.");
  if (offer.status !== OfferStatus.DRAFT) {
    throw new DomainRuleError("فقط پیشنهادهای پیش‌نویس قابل ارسال هستند.");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.offer.update({
      where: { id: offerId },
      data: { status: OfferStatus.SENT },
    });

    if (offer.request.status !== ProductRequestStatus.OFFERED) {
      await tx.productRequest.update({
        where: { id: offer.request.id },
        data: { status: ProductRequestStatus.OFFERED },
      });
      await tx.requestStatusHistory.create({
        data: {
          requestId: offer.request.id,
          fromStatus: offer.request.status,
          toStatus: ProductRequestStatus.OFFERED,
          changedById: auth.userId,
          reason: `ارسال پیشنهاد «${offer.title}»`,
        },
      });
    }

    await recordAuditLog({
      actorId: auth.userId,
      action: "offer.published",
      entityType: "Offer",
      entityId: offerId,
    }, tx);

    return updated;
  });
}

export async function withdrawOffer(auth: AuthContext, offerId: string) {
  requirePermission(auth, "offers.manage");
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    select: { id: true, status: true },
  });
  if (!offer) throw new NotFoundError("پیشنهاد یافت نشد.");
  if (offer.status === OfferStatus.SELECTED) {
    throw new DomainRuleError("پیشنهاد انتخاب‌شده قابل پس‌گرفتن نیست.");
  }

  const updated = await prisma.offer.update({
    where: { id: offerId },
    data: { status: OfferStatus.WITHDRAWN },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "offer.withdrawn",
    entityType: "Offer",
    entityId: offerId,
  });

  return updated;
}

/**
 * Customer-facing offer list for a single request.
 * Uses strict field selection and DTO redaction to never expose cost/profit.
 */
export async function getCustomerOffersForRequest(
  auth: AuthContext,
  requestId: string,
) {
  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true, userId: true },
  });
  if (!request) {
    throw new NotFoundError("درخواست یافت نشد.");
  }

  requireOwnerOrPermission(auth, request.userId, "requests.read.all");

  const offers = await prisma.offer.findMany({
    where: {
      requestId,
      status: {
        in: [
          OfferStatus.SENT,
          OfferStatus.VIEWED,
          OfferStatus.SELECTED,
          OfferStatus.EXPIRED,
        ],
      },
    },
    orderBy: [{ matchScore: "desc" }, { sellingPriceRial: "asc" }],
    select: CUSTOMER_OFFER_SELECT,
  });

  // Mark newly viewed offers by the customer owner
  if (request.userId === auth.userId) {
    const sentIds = offers
      .filter((o) => o.status === OfferStatus.SENT)
      .map((o) => o.id);
    if (sentIds.length > 0) {
      await prisma.offer.updateMany({
        where: { id: { in: sentIds }, status: OfferStatus.SENT },
        data: { status: OfferStatus.VIEWED },
      });
    }
  }

  return offers.map(serializeOfferForCustomer);
}

export async function listAllCustomerOffers(auth: AuthContext) {
  requirePermission(auth, "offers.read.own");

  const offers = await prisma.offer.findMany({
    where: {
      request: { userId: auth.userId },
      status: {
        in: [
          OfferStatus.SENT,
          OfferStatus.VIEWED,
          OfferStatus.SELECTED,
          OfferStatus.EXPIRED,
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    select: {
      ...CUSTOMER_OFFER_SELECT,
      request: {
        select: { id: true, title: true, requestCode: true, status: true },
      },
    },
  });

  return offers.map((o) => ({
    ...serializeOfferForCustomer(o),
    request: o.request,
  }));
}
