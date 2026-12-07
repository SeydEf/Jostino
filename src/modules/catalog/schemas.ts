import { AttributeFieldType } from "@prisma/client";
import { z } from "zod";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_REGEX = /^[a-z][a-z0-9_]{1,60}$/;

export const createCategorySchema = z.object({
  parentId: z.string().optional().nullable(),
  slug: z
    .string({ required_error: "شناسه یکتا (Slug) الزامی است." })
    .trim()
    .toLowerCase()
    .regex(SLUG_REGEX, "Slug باید فقط شامل حروف انگلیسی کوچک، عدد و خط تیره باشد."),
  name: z
    .string({ required_error: "نام دسته‌بندی الزامی است." })
    .trim()
    .min(2, "نام دسته‌بندی باید حداقل ۲ کاراکتر باشد.")
    .max(120),
  description: z.string().trim().max(500).optional().nullable(),
  iconName: z.string().trim().max(60).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema.partial();

export const attributeOptionInputSchema = z.object({
  value: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(160),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const createAttributeSchema = z.object({
  categoryId: z.string().min(1, "شناسه دسته‌بندی الزامی است."),
  key: z
    .string({ required_error: "شناسه فنی فیلد الزامی است." })
    .trim()
    .toLowerCase()
    .regex(
      KEY_REGEX,
      "شناسه فیلد باید با حرف انگلیسی کوچک شروع شود و فقط شامل حروف، عدد و _ باشد.",
    ),
  title: z
    .string({ required_error: "عنوان فیلد الزامی است." })
    .trim()
    .min(2)
    .max(120),
  description: z.string().trim().max(300).optional().nullable(),
  fieldType: z.nativeEnum(AttributeFieldType),
  isRequired: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  importanceWeight: z.coerce.number().int().min(1).max(5).default(3),
  validationConfig: z.record(z.string(), z.unknown()).optional().nullable(),
  defaultValue: z.unknown().optional().nullable(),
  options: z.array(attributeOptionInputSchema).default([]),
});

export const updateAttributeSchema = createAttributeSchema
  .omit({ categoryId: true, key: true })
  .partial();
