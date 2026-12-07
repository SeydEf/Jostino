import {
  DeliveryMethod,
  OfferCondition,
  OfferPaymentMode,
} from "@prisma/client";
import { z } from "zod";
import { toEnglishDigits } from "@/lib/utils/digits";

const tomanNumberSchema = z
  .union([z.number(), z.string()])
  .transform((val, ctx) => {
    const raw =
      typeof val === "number"
        ? val
        : Number(toEnglishDigits(val).replace(/[,٬\s_]/g, ""));
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "مبلغ باید عدد صحیح نامنفی به تومان باشد.",
      });
      return z.NEVER;
    }
    return raw;
  });

export const offerItemInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  brand: z.string().trim().max(120).optional().nullable(),
  model: z.string().trim().max(120).optional().nullable(),
  quantity: z.coerce.number().int().min(1).default(1),
  unitPriceToman: tomanNumberSchema,
  specsJson: z.record(z.string(), z.string()).optional().nullable(),
});

export const createOfferSchema = z
  .object({
    title: z
      .string({ required_error: "نام محصول پیشنهادی الزامی است." })
      .trim()
      .min(2)
      .max(200),
    brand: z.string().trim().max(120).optional().nullable(),
    model: z.string().trim().max(120).optional().nullable(),
    condition: z.nativeEnum(OfferCondition),
    authenticityNote: z.string().trim().max(500).optional().nullable(),
    differenceNote: z.string().trim().max(2000).optional().nullable(),
    warrantyInfo: z.string().trim().max(300).optional().nullable(),
    purchasePriceToman: tomanNumberSchema,
    ancillaryCostsToman: tomanNumberSchema.default(0),
    sellingPriceToman: tomanNumberSchema,
    deliveryFeeToman: tomanNumberSchema.default(0),
    leadTimeDays: z.coerce.number().int().min(0).max(365),
    expiresAt: z.string().refine((val) => {
      const d = new Date(val);
      return !Number.isNaN(d.getTime()) && d.getTime() > Date.now();
    }, "تاریخ انقضای پیشنهاد باید در آینده باشد."),
    paymentMode: z
      .nativeEnum(OfferPaymentMode)
      .default(OfferPaymentMode.FULL_ONLY),
    depositPercent: z.coerce.number().int().min(1).max(99).optional().nullable(),
    depositAmountToman: tomanNumberSchema.optional().nullable(),
    balanceDueDays: z.coerce.number().int().min(1).max(90).optional().nullable(),
    requireFullBeforeShip: z.boolean().default(true),
    allowedDeliveryMethods: z
      .array(z.nativeEnum(DeliveryMethod))
      .min(1, "حداقل یک روش تحویل انتخاب کنید.")
      .default([DeliveryMethod.SHIPPING, DeliveryMethod.PICKUP]),
    paymentTermsNote: z.string().trim().max(500).optional().nullable(),
    deliveryTermsNote: z.string().trim().max(500).optional().nullable(),
    items: z.array(offerItemInputSchema).default([]),
    attachmentFileIds: z.array(z.string().min(1)).max(6).default([]),
    attributeMatches: z
      .record(z.string(), z.enum(["EXACT", "PARTIAL", "MISMATCH"]))
      .default({}),
    overrideMatchScore: z.coerce.number().min(0).max(100).optional().nullable(),
    matchScoreNote: z.string().trim().max(400).optional().nullable(),
    publishImmediately: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.sellingPriceToman <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sellingPriceToman"],
        message: "قیمت نهایی فروش باید بزرگ‌تر از صفر باشد.",
      });
    }
    if (
      data.paymentMode === OfferPaymentMode.DEPOSIT_ALLOWED &&
      !data.depositPercent &&
      !data.depositAmountToman
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["depositPercent"],
        message: "برای پرداخت بیعانه، درصد یا مبلغ بیعانه را مشخص کنید.",
      });
    }
    if (
      data.overrideMatchScore !== undefined &&
      data.overrideMatchScore !== null &&
      (!data.matchScoreNote || data.matchScoreNote.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["matchScoreNote"],
        message: "برای تغییر دستی امتیاز تطابق، نوشتن توضیح الزامی است.",
      });
    }
  });
