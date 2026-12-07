import { AttributeFieldType, Prisma } from "@prisma/client";
import { z } from "zod";
import { toEnglishDigits } from "@/lib/utils/digits";
import { ValidationError } from "@/lib/utils/errors";
import type {
  AttributeValidationConfig,
  DynamicAttributeDTO,
} from "@/modules/catalog/types";

function isEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string" && val.trim() === "") return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
}

function buildFieldSchema(attr: DynamicAttributeDTO): z.ZodTypeAny {
  const cfg: AttributeValidationConfig = attr.validationConfig ?? {};
  const optionValues = attr.options.map((o) => o.value);

  switch (attr.fieldType) {
    case AttributeFieldType.TEXT:
    case AttributeFieldType.TEXTAREA: {
      let s = z.string({
        required_error: `فیلد «${attr.title}» الزامی است.`,
        invalid_type_error: `مقدار «${attr.title}» باید متن باشد.`,
      }).trim();

      if (attr.isRequired) {
        s = s.min(1, `فیلد «${attr.title}» الزامی است.`);
      }
      if (typeof cfg.minLength === "number") {
        s = s.min(
          cfg.minLength,
          `حداقل طول «${attr.title}» باید ${cfg.minLength} کاراکتر باشد.`,
        );
      }
      if (typeof cfg.maxLength === "number") {
        s = s.max(
          cfg.maxLength,
          `حداکثر طول «${attr.title}» باید ${cfg.maxLength} کاراکتر باشد.`,
        );
      }
      if (cfg.pattern) {
        const regex = new RegExp(cfg.pattern);
        s = s.regex(regex, `فرمت «${attr.title}» معتبر نیست.`);
      }

      return attr.isRequired
        ? s
        : z.preprocess((v) => (isEmptyValue(v) ? undefined : v), s.optional());
    }

    case AttributeFieldType.NUMBER: {
      let n = z.number({
        required_error: `فیلد «${attr.title}» الزامی است.`,
        invalid_type_error: `مقدار «${attr.title}» باید عدد معتبر باشد.`,
      });

      if (cfg.integer) {
        n = n.int(`مقدار «${attr.title}» باید عدد صحیح باشد.`);
      }
      if (typeof cfg.min === "number") {
        n = n.min(cfg.min, `مقدار «${attr.title}» نباید کمتر از ${cfg.min} باشد.`);
      }
      if (typeof cfg.max === "number") {
        n = n.max(cfg.max, `مقدار «${attr.title}» نباید بیشتر از ${cfg.max} باشد.`);
      }

      const preprocessNumber = (val: unknown) => {
        if (isEmptyValue(val)) return undefined;
        if (typeof val === "number") return Number.isFinite(val) ? val : NaN;
        if (typeof val === "string") {
          const normalized = toEnglishDigits(val).replace(/[,٬\s]/g, "");
          const parsed = Number(normalized);
          return Number.isFinite(parsed) ? parsed : NaN;
        }
        return val;
      };

      return attr.isRequired
        ? z.preprocess(preprocessNumber, n)
        : z.preprocess(preprocessNumber, n.optional());
    }

    case AttributeFieldType.SELECT:
    case AttributeFieldType.RADIO: {
      const schema = z
        .string({ required_error: `انتخاب «${attr.title}» الزامی است.` })
        .refine(
          (val) => optionValues.length === 0 || optionValues.includes(val),
          `گزینه انتخاب‌شده برای «${attr.title}» معتبر نیست.`,
        );

      return attr.isRequired
        ? schema
        : z.preprocess(
            (v) => (isEmptyValue(v) ? undefined : v),
            schema.optional(),
          );
    }

    case AttributeFieldType.MULTI_SELECT: {
      const arr = z
        .array(z.string(), {
          required_error: `انتخاب «${attr.title}» الزامی است.`,
        })
        .superRefine((vals, ctx) => {
          if (
            optionValues.length > 0 &&
            !vals.every((v) => optionValues.includes(v))
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `یکی از گزینه‌های «${attr.title}» معتبر نیست.`,
            });
          }
          if (attr.isRequired && vals.length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `حداقل یک گزینه برای «${attr.title}» انتخاب کنید.`,
            });
          }
          if (typeof cfg.minItems === "number" && vals.length < cfg.minItems) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `حداقل ${cfg.minItems} گزینه برای «${attr.title}» انتخاب کنید.`,
            });
          }
          if (typeof cfg.maxItems === "number" && vals.length > cfg.maxItems) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `حداکثر ${cfg.maxItems} گزینه برای «${attr.title}» مجاز است.`,
            });
          }
        });

      return attr.isRequired
        ? arr
        : z.preprocess((v) => (isEmptyValue(v) ? undefined : v), arr.optional());
    }

    case AttributeFieldType.CHECKBOX: {
      // Supports multi-option checkboxes OR single boolean agreement checkbox
      if (optionValues.length > 0) {
        const arr = z
          .array(z.string())
          .refine(
            (vals) => vals.every((v) => optionValues.includes(v)),
            `گزینه انتخاب‌شده برای «${attr.title}» معتبر نیست.`,
          )
          .refine(
            (vals) => !attr.isRequired || vals.length > 0,
            `حداقل یک مورد در «${attr.title}» انتخاب کنید.`,
          );
        return attr.isRequired
          ? arr
          : z.preprocess(
              (v) => (isEmptyValue(v) ? undefined : v),
              arr.optional(),
            );
      }

      const boolSchema = z.boolean({
        required_error: `تأیید «${attr.title}» الزامی است.`,
      });
      return attr.isRequired
        ? boolSchema.refine((v) => v === true, `تأیید «${attr.title}» الزامی است.`)
        : boolSchema.optional();
    }

    case AttributeFieldType.BOOLEAN: {
      const boolSchema = z.preprocess((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return val;
      }, z.boolean({ required_error: `تعیین وضعیت «${attr.title}» الزامی است.` }));

      return attr.isRequired
        ? boolSchema
        : z.preprocess(
            (v) => (v === undefined || v === null || v === "" ? undefined : v),
            boolSchema.optional(),
          );
    }

    case AttributeFieldType.DATE: {
      const dateSchema = z
        .string({ required_error: `تاریخ «${attr.title}» الزامی است.` })
        .trim()
        .refine(
          (v) => !Number.isNaN(Date.parse(v)),
          `فرمت تاریخ «${attr.title}» معتبر نیست.`,
        );

      return attr.isRequired
        ? dateSchema
        : z.preprocess(
            (v) => (isEmptyValue(v) ? undefined : v),
            dateSchema.optional(),
          );
    }

    case AttributeFieldType.RANGE: {
      const minBound = typeof cfg.min === "number" ? cfg.min : undefined;
      const maxBound = typeof cfg.max === "number" ? cfg.max : undefined;

      const singleOrInterval = z
        .union([
          z.number(),
          z.object({
            min: z.number(),
            max: z.number(),
          }),
        ])
        .superRefine((val, ctx) => {
          if (typeof val === "number") {
            if (minBound !== undefined && val < minBound) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `مقدار «${attr.title}» نباید کمتر از ${minBound} باشد.`,
              });
            }
            if (maxBound !== undefined && val > maxBound) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `مقدار «${attr.title}» نباید بیشتر از ${maxBound} باشد.`,
              });
            }
          } else {
            if (val.min > val.max) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `حداقل بازه «${attr.title}» نباید از حداکثر بیشتر باشد.`,
              });
            }
            if (minBound !== undefined && val.min < minBound) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `حداقل بازه «${attr.title}» نباید کمتر از ${minBound} باشد.`,
              });
            }
            if (maxBound !== undefined && val.max > maxBound) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `حداکثر بازه «${attr.title}» نباید بیشتر از ${maxBound} باشد.`,
              });
            }
          }
        });

      const preprocessRange = (v: unknown) => {
        if (isEmptyValue(v)) return undefined;
        if (typeof v === "string") {
          const parsed = Number(toEnglishDigits(v));
          return Number.isFinite(parsed) ? parsed : NaN;
        }
        return v;
      };

      return attr.isRequired
        ? z.preprocess(preprocessRange, singleOrInterval)
        : z.preprocess(preprocessRange, singleOrInterval.optional());
    }

    case AttributeFieldType.COLOR: {
      const colorSchema = z
        .string({ required_error: `انتخاب رنگ «${attr.title}» الزامی است.` })
        .trim()
        .regex(
          /^#[0-9a-fA-F]{6}$/,
          `کد رنگ «${attr.title}» باید به فرمت Hex معتبر (مثلاً #2481cc) باشد.`,
        );

      return attr.isRequired
        ? colorSchema
        : z.preprocess(
            (v) => (isEmptyValue(v) ? undefined : v),
            colorSchema.optional(),
          );
    }

    case AttributeFieldType.FILE_UPLOAD: {
      const maxFiles = cfg.maxFiles ?? 5;
      const filesSchema = z
        .array(z.string().min(1))
        .max(maxFiles, `حداکثر ${maxFiles} فایل برای «${attr.title}» مجاز است.`)
        .refine(
          (vals) => !attr.isRequired || vals.length > 0,
          `آپلود فایل برای «${attr.title}» الزامی است.`,
        );

      return attr.isRequired
        ? filesSchema
        : z.preprocess(
            (v) => (isEmptyValue(v) ? undefined : v),
            filesSchema.optional(),
          );
    }
  }
}

export function buildDynamicAttributesSchema(
  attributes: DynamicAttributeDTO[],
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const attr of attributes) {
    shape[attr.key] = buildFieldSchema(attr);
  }
  return z.object(shape);
}

export interface PreparedAttributeValue {
  attributeId: string;
  valueJson: Prisma.InputJsonValue;
  textValue: string | null;
  numberValue: number | null;
  booleanValue: boolean | null;
  dateValue: Date | null;
}

export function validateAndPrepareAttributeValues(
  attributes: DynamicAttributeDTO[],
  rawInput: Record<string, unknown>,
): PreparedAttributeValue[] {
  const schema = buildDynamicAttributesSchema(attributes);
  const parsed = schema.safeParse(rawInput ?? {});

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue?.message ?? "مشخصات اختصاصی کالا معتبر نیست.",
      parsed.error.issues,
    );
  }

  const results: PreparedAttributeValue[] = [];
  for (const attr of attributes) {
    const val = parsed.data[attr.key];
    if (val === undefined || val === null) {
      continue;
    }

    let textValue: string | null = null;
    let numberValue: number | null = null;
    let booleanValue: boolean | null = null;
    let dateValue: Date | null = null;

    if (typeof val === "string") {
      textValue = val.slice(0, 500);
      if (attr.fieldType === AttributeFieldType.DATE) {
        const d = new Date(val);
        if (!Number.isNaN(d.getTime())) dateValue = d;
      }
    } else if (typeof val === "number") {
      numberValue = val;
    } else if (typeof val === "boolean") {
      booleanValue = val;
    } else if (Array.isArray(val)) {
      textValue = val.join(",").slice(0, 500);
    } else if (typeof val === "object" && "min" in val && typeof val.min === "number") {
      numberValue = val.min;
    }

    results.push({
      attributeId: attr.id,
      valueJson: val as Prisma.InputJsonValue,
      textValue,
      numberValue,
      booleanValue,
      dateValue,
    });
  }

  return results;
}
