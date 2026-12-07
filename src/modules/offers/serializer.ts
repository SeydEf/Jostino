import { rialToTomanNumber } from "@/lib/money";

export interface CustomerOfferSource {
  id: string;
  requestId: string;
  title: string;
  brand: string | null;
  model: string | null;
  condition: string;
  authenticityNote: string | null;
  differenceNote: string | null;
  warrantyInfo: string | null;
  matchScore: number;
  isMatchScoreOverridden: boolean;
  matchScoreBreakdown: unknown;
  matchScoreNote: string | null;
  sellingPriceRial: bigint;
  deliveryFeeRial: bigint;
  leadTimeDays: number;
  expiresAt: Date;
  paymentMode: string;
  depositPercent: number | null;
  depositAmountRial: bigint | null;
  balanceDueDays: number | null;
  requireFullBeforeShip: boolean;
  allowedDeliveryMethods: string[];
  paymentTermsNote: string | null;
  deliveryTermsNote: string | null;
  status: string;
  createdAt: Date;
  items?: Array<{
    id: string;
    name: string;
    brand: string | null;
    model: string | null;
    quantity: number;
    unitPriceRial: bigint;
    specsJson: unknown;
  }>;
  attachments?: Array<{
    id: string;
    caption: string | null;
    file: { id: string; originalName: string; mimeType: string };
  }>;
}

/**
 * Strictly projects an Offer for customer consumption.
 * NEVER includes purchasePriceRial, ancillaryCostsRial, estimatedProfitRial, or internal creator data.
 */
export function serializeOfferForCustomer(offer: CustomerOfferSource) {
  const totalWithDeliveryRial = offer.sellingPriceRial + offer.deliveryFeeRial;
  return {
    id: offer.id,
    requestId: offer.requestId,
    title: offer.title,
    brand: offer.brand,
    model: offer.model,
    condition: offer.condition,
    authenticityNote: offer.authenticityNote,
    differenceNote: offer.differenceNote,
    warrantyInfo: offer.warrantyInfo,
    matchScore: offer.matchScore,
    isMatchScoreOverridden: offer.isMatchScoreOverridden,
    matchScoreBreakdown: offer.matchScoreBreakdown,
    matchScoreNote: offer.matchScoreNote,
    sellingPriceRial: offer.sellingPriceRial.toString(),
    sellingPriceToman: rialToTomanNumber(offer.sellingPriceRial),
    deliveryFeeRial: offer.deliveryFeeRial.toString(),
    deliveryFeeToman: rialToTomanNumber(offer.deliveryFeeRial),
    totalWithDeliveryRial: totalWithDeliveryRial.toString(),
    totalWithDeliveryToman: rialToTomanNumber(totalWithDeliveryRial),
    leadTimeDays: offer.leadTimeDays,
    expiresAt: offer.expiresAt.toISOString(),
    paymentMode: offer.paymentMode,
    depositPercent: offer.depositPercent,
    depositAmountRial: offer.depositAmountRial?.toString() ?? null,
    depositAmountToman:
      offer.depositAmountRial !== null
        ? rialToTomanNumber(offer.depositAmountRial)
        : null,
    balanceDueDays: offer.balanceDueDays,
    requireFullBeforeShip: offer.requireFullBeforeShip,
    allowedDeliveryMethods: offer.allowedDeliveryMethods,
    paymentTermsNote: offer.paymentTermsNote,
    deliveryTermsNote: offer.deliveryTermsNote,
    status: offer.status,
    createdAt: offer.createdAt.toISOString(),
    items: (offer.items ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      model: item.model,
      quantity: item.quantity,
      unitPriceRial: item.unitPriceRial.toString(),
      unitPriceToman: rialToTomanNumber(item.unitPriceRial),
      specsJson: item.specsJson,
    })),
    attachments: (offer.attachments ?? []).map((att) => ({
      id: att.id,
      caption: att.caption,
      fileId: att.file.id,
      originalName: att.file.originalName,
      mimeType: att.file.mimeType,
      url: `/api/files/${att.file.id}`,
    })),
  };
}
