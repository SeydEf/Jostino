import {
  DeadlineType,
  DeliveryMethod,
  PurchasePriority,
} from "@prisma/client";
import { z } from "zod";
import { toEnglishDigits } from "@/lib/utils/digits";

const optionalTomanSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined || val === "") {
      return null;
    }
    const raw =
      typeof val === "number"
        ? val
        : Number(toEnglishDigits(val).replace(/[,٬\s_]/g, ""));
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "مبلغ بودجه باید عدد صحیح نامنفی به تومان باشد.",
      });
      return z.NEVER;
    }
    return raw;
  });

export const createProductRequestSchema = z
  .object({
    title: z
      .string({ required_error: "عنوان درخواست الزامی است." })
      .trim()
      .min(3, "عنوان درخواست باید حداقل ۳ کاراکتر باشد.")
      .max(200, "عنوان درخواست نباید بیشتر از ۲۰۰ کاراکتر باشد."),
    categoryId: z.string().min(1, "انتخاب دسته‌بندی الزامی است."),
    subcategoryId: z.string().optional().nullable(),
    description: z.string().trim().max(4000).optional().nullable(),
    quantity: z.coerce
      .number({ invalid_type_error: "تعداد باید عدد باشد." })
      .int("تعداد باید عدد صحیح باشد.")
      .min(1, "تعداد باید حداقل ۱ باشد.")
      .max(100000, "تعداد بیش از حد مجاز است."),
    budgetMinToman: optionalTomanSchema,
    budgetMaxToman: optionalTomanSchema,
    priority: z.nativeEnum(PurchasePriority).default(PurchasePriority.BALANCED),
    deadlineType: z.nativeEnum(DeadlineType).default(DeadlineType.OPEN_ENDED),
    deadlineAt: z.string().optional().nullable(),
    preferredDelivery: z
      .nativeEnum(DeliveryMethod)
      .default(DeliveryMethod.SHIPPING),
    attributes: z.record(z.string(), z.unknown()).default({}),
    attachmentFileIds: z.array(z.string().min(1)).max(8).default([]),
    submitImmediately: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      data.budgetMinToman !== null &&
      data.budgetMaxToman !== null &&
      data.budgetMinToman > data.budgetMaxToman
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["budgetMaxToman"],
        message: "حداکثر بودجه نمی‌تواند کمتر از حداقل بودجه باشد.",
      });
    }

    if (data.deadlineType === DeadlineType.FIXED_DATE) {
      if (!data.deadlineAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deadlineAt"],
          message: "برای مهلت زمان‌دار، انتخاب تاریخ الزامی است.",
        });
      } else {
        const parsed = new Date(data.deadlineAt);
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["deadlineAt"],
            message: "تاریخ مهلت باید در آینده باشد.",
          });
        }
      }
    }
  });

export const extendDeadlineSchema = z.object({
  deadlineAt: z
    .string({ required_error: "تاریخ جدید الزامی است." })
    .refine((val) => {
      const d = new Date(val);
      return !Number.isNaN(d.getTime()) && d.getTime() > Date.now();
    }, "تاریخ جدید مهلت باید در آینده باشد."),
});

export const replyNeedsInfoSchema = z.object({
  message: z
    .string({ required_error: "متن پاسخ الزامی است." })
    .trim()
    .min(2, "توضیحات تکمیلی نمی‌تواند خالی باشد.")
    .max(2000),
  attachmentFileIds: z.array(z.string().min(1)).max(5).default([]),
});

export type CreateProductRequestInput = z.infer<
  typeof createProductRequestSchema
>;
