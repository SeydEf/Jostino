import { randomInt } from "crypto";
import {
  AttributeFieldType,
  DeadlineType,
  Prisma,
  ProductRequestStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { tomanToRial } from "@/lib/money";
import {
  DomainRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { validateAndPrepareAttributeValues } from "@/lib/validation/dynamic-form";
import type { AuthContext } from "@/modules/auth/types";
import {
  createProductRequestSchema,
  extendDeadlineSchema,
  replyNeedsInfoSchema,
} from "@/modules/requests/schemas";
import {
  assertValidRequestTransition,
  CUSTOMER_CANCELLABLE_STATUSES,
} from "@/modules/requests/state-machine";
import {
  requireOwnerOrPermission,
  requirePermission,
} from "@/server/policies/rbac";
import {
  findRequestDetailById,
  getCustomerDashboardCounts,
  listRequestsForCustomer,
} from "@/server/repositories/request.repository";
import { recordAuditLog } from "@/server/services/audit.service";
import { getDynamicFormSchemaForCategory } from "@/server/services/catalog.service";

function generateRequestCode(): string {
  const randomDigits = randomInt(100000, 999999);
  return `JST-${randomDigits}`;
}

async function verifyOwnedFileIds(
  fileIds: string[],
  userId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  if (fileIds.length === 0) return;
  const uniqueIds = Array.from(new Set(fileIds));
  const files = await tx.storedFile.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, uploadedById: true },
  });

  if (files.length !== uniqueIds.length) {
    throw new ValidationError("برخی از فایل‌های پیوست یافت نشدند.");
  }

  for (const f of files) {
    if (f.uploadedById !== userId) {
      throw new ForbiddenError("امکان استفاده از فایل‌های کاربران دیگر وجود ندارد.");
    }
  }
}

export async function createProductRequest(
  auth: AuthContext,
  rawInput: unknown,
) {
  requirePermission(auth, "requests.create");
  const input = createProductRequestSchema.parse(rawInput);

  const { attributes } = await getDynamicFormSchemaForCategory(
    input.categoryId,
    input.subcategoryId,
  );

  const preparedAttributes = validateAndPrepareAttributeValues(
    attributes,
    input.attributes,
  );

  // Collect all FILE_UPLOAD attribute file IDs + reference attachment file IDs
  const attributeFileIds: string[] = [];
  for (const attr of attributes) {
    if (attr.fieldType === AttributeFieldType.FILE_UPLOAD) {
      const val = input.attributes[attr.key];
      if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === "string") attributeFileIds.push(item);
        }
      }
    }
  }

  const allFileIds = [...input.attachmentFileIds, ...attributeFileIds];

  const budgetMinRial =
    input.budgetMinToman !== null ? tomanToRial(input.budgetMinToman) : null;
  const budgetMaxRial =
    input.budgetMaxToman !== null ? tomanToRial(input.budgetMaxToman) : null;

  const initialStatus = input.submitImmediately
    ? ProductRequestStatus.SUBMITTED
    : ProductRequestStatus.DRAFT;

  const now = new Date();
  const deadlineAt =
    input.deadlineType === DeadlineType.FIXED_DATE && input.deadlineAt
      ? new Date(input.deadlineAt)
      : null;

  const created = await prisma.$transaction(async (tx) => {
    await verifyOwnedFileIds(allFileIds, auth.userId, tx);

    let requestCode = generateRequestCode();
    // Ensure uniqueness in rare collision case
    const existingCode = await tx.productRequest.findUnique({
      where: { requestCode },
      select: { id: true },
    });
    if (existingCode) {
      requestCode = `${generateRequestCode()}${randomInt(10, 99)}`;
    }

    const request = await tx.productRequest.create({
      data: {
        requestCode,
        userId: auth.userId,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId ?? null,
        title: input.title,
        description: input.description ?? null,
        quantity: input.quantity,
        budgetMinRial,
        budgetMaxRial,
        priority: input.priority,
        deadlineType: input.deadlineType,
        deadlineAt,
        preferredDelivery: input.preferredDelivery,
        status: initialStatus,
        submittedAt: input.submitImmediately ? now : null,
      },
    });

    if (preparedAttributes.length > 0) {
      await tx.requestAttributeValue.createMany({
        data: preparedAttributes.map((attr) => ({
          requestId: request.id,
          attributeId: attr.attributeId,
          valueJson: attr.valueJson,
          textValue: attr.textValue,
          numberValue: attr.numberValue,
          booleanValue: attr.booleanValue,
          dateValue: attr.dateValue,
        })),
      });
    }

    if (input.attachmentFileIds.length > 0) {
      await tx.requestAttachment.createMany({
        data: input.attachmentFileIds.map((fileId, idx) => ({
          requestId: request.id,
          fileId,
          displayOrder: idx,
        })),
      });
    }

    await tx.requestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: null,
        toStatus: initialStatus,
        changedById: auth.userId,
        reason: input.submitImmediately
          ? "ثبت و ارسال درخواست توسط مشتری"
          : "ذخیره پیش‌نویس درخواست",
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.created",
        entityType: "ProductRequest",
        entityId: request.id,
        afterJson: {
          requestCode: request.requestCode,
          status: request.status,
          categoryId: request.categoryId,
        },
      },
      tx,
    );

    return request;
  });

  return created;
}

export async function getCustomerRequests(
  auth: AuthContext,
  statusFilter?: ProductRequestStatus,
) {
  requirePermission(auth, "requests.read.own");
  return listRequestsForCustomer(auth.userId, statusFilter);
}

export async function getCustomerDashboardSummary(auth: AuthContext) {
  requirePermission(auth, "requests.read.own");
  const [counts, recentRequests] = await Promise.all([
    getCustomerDashboardCounts(auth.userId),
    prisma.productRequest.findMany({
      where: { userId: auth.userId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: {
        category: { select: { name: true } },
      },
    }),
  ]);
  return { counts, recentRequests };
}

export async function getAuthorizedRequestDetail(
  auth: AuthContext,
  requestId: string,
) {
  const detail = await findRequestDetailById(requestId);
  if (!detail) {
    throw new NotFoundError("درخواست موردنظر یافت نشد.");
  }
  requireOwnerOrPermission(auth, detail.userId, "requests.read.all");
  return detail;
}

export async function submitDraftRequest(auth: AuthContext, requestId: string) {
  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true, userId: true, status: true },
  });
  if (!request) throw new NotFoundError("درخواست یافت نشد.");
  if (request.userId !== auth.userId) {
    throw new ForbiddenError();
  }

  assertValidRequestTransition(request.status, ProductRequestStatus.SUBMITTED);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.productRequest.update({
      where: { id: request.id },
      data: {
        status: ProductRequestStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    await tx.requestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: request.status,
        toStatus: ProductRequestStatus.SUBMITTED,
        changedById: auth.userId,
        reason: "ارسال پیش‌نویس برای بررسی تیم تأمین",
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.submitted",
        entityType: "ProductRequest",
        entityId: request.id,
      },
      tx,
    );

    return updated;
  });
}

export async function cancelCustomerRequest(
  auth: AuthContext,
  requestId: string,
  reason?: string,
) {
  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true, userId: true, status: true },
  });
  if (!request) throw new NotFoundError("درخواست یافت نشد.");
  if (request.userId !== auth.userId) {
    throw new ForbiddenError();
  }

  if (!CUSTOMER_CANCELLABLE_STATUSES.includes(request.status)) {
    throw new DomainRuleError(
      "در این مرحله امکان لغو درخواست توسط مشتری وجود ندارد.",
    );
  }
  assertValidRequestTransition(request.status, ProductRequestStatus.CANCELLED);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.productRequest.update({
      where: { id: request.id },
      data: {
        status: ProductRequestStatus.CANCELLED,
        closedAt: new Date(),
      },
    });

    await tx.requestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: request.status,
        toStatus: ProductRequestStatus.CANCELLED,
        changedById: auth.userId,
        reason: reason?.trim() || "لغو درخواست توسط مشتری",
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.cancelled_by_customer",
        entityType: "ProductRequest",
        entityId: request.id,
        beforeJson: { status: request.status },
        afterJson: { status: ProductRequestStatus.CANCELLED },
      },
      tx,
    );

    return updated;
  });
}

export async function extendRequestDeadline(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  const input = extendDeadlineSchema.parse(rawInput);
  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      userId: true,
      status: true,
      deadlineType: true,
      deadlineAt: true,
    },
  });
  if (!request) throw new NotFoundError("درخواست یافت نشد.");
  if (request.userId !== auth.userId) {
    throw new ForbiddenError();
  }

  if (
    request.status === ProductRequestStatus.CANCELLED ||
    request.status === ProductRequestStatus.CLOSED ||
    request.status === ProductRequestStatus.CONVERTED_TO_ORDER ||
    request.status === ProductRequestStatus.UNSUCCESSFUL
  ) {
    throw new DomainRuleError("برای درخواست‌های نهایی‌شده امکان تمدید مهلت وجود ندارد.");
  }

  const newDeadline = new Date(input.deadlineAt);
  const shouldReopen = request.status === ProductRequestStatus.EXPIRED;
  if (shouldReopen) {
    assertValidRequestTransition(request.status, ProductRequestStatus.SUBMITTED);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.productRequest.update({
      where: { id: request.id },
      data: {
        deadlineType: DeadlineType.FIXED_DATE,
        deadlineAt: newDeadline,
        deadlineReminderSentAt: null,
        ...(shouldReopen ? { status: ProductRequestStatus.SUBMITTED } : {}),
      },
    });

    await tx.requestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: request.status,
        toStatus: shouldReopen ? ProductRequestStatus.SUBMITTED : request.status,
        changedById: auth.userId,
        reason: "تمدید مهلت دریافت نتیجه توسط مشتری",
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.deadline_extended",
        entityType: "ProductRequest",
        entityId: request.id,
        beforeJson: { deadlineAt: request.deadlineAt },
        afterJson: { deadlineAt: newDeadline },
      },
      tx,
    );

    return updated;
  });
}

export async function replyToRequestInfo(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  const input = replyNeedsInfoSchema.parse(rawInput);
  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true, userId: true, status: true, description: true },
  });
  if (!request) throw new NotFoundError("درخواست یافت نشد.");
  if (request.userId !== auth.userId) {
    throw new ForbiddenError();
  }

  if (request.status !== ProductRequestStatus.NEEDS_INFORMATION) {
    throw new DomainRuleError("درخواست در وضعیت نیازمند اطلاعات تکمیلی نیست.");
  }

  assertValidRequestTransition(
    request.status,
    ProductRequestStatus.UNDER_REVIEW,
  );

  return prisma.$transaction(async (tx) => {
    await verifyOwnedFileIds(input.attachmentFileIds, auth.userId, tx);

    const updatedDescription = request.description
      ? `${request.description}\n\n[توضیحات تکمیلی مشتری]: ${input.message}`
      : `[توضیحات تکمیلی مشتری]: ${input.message}`;

    const updated = await tx.productRequest.update({
      where: { id: request.id },
      data: {
        status: ProductRequestStatus.UNDER_REVIEW,
        description: updatedDescription,
      },
    });

    if (input.attachmentFileIds.length > 0) {
      const existingCount = await tx.requestAttachment.count({
        where: { requestId: request.id },
      });
      await tx.requestAttachment.createMany({
        data: input.attachmentFileIds.map((fileId, idx) => ({
          requestId: request.id,
          fileId,
          displayOrder: existingCount + idx,
        })),
      });
    }

    await tx.requestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: ProductRequestStatus.NEEDS_INFORMATION,
        toStatus: ProductRequestStatus.UNDER_REVIEW,
        changedById: auth.userId,
        reason: input.message,
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.info_replied",
        entityType: "ProductRequest",
        entityId: request.id,
      },
      tx,
    );

    return updated;
  });
}
