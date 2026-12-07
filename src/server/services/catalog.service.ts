import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import {
  createAttributeSchema,
  createCategorySchema,
  updateAttributeSchema,
  updateCategorySchema,
} from "@/modules/catalog/schemas";
import { requirePermission } from "@/server/policies/rbac";
import {
  findActiveCategoryAttributes,
  listActiveCategoriesTree,
} from "@/server/repositories/catalog.repository";
import { recordAuditLog } from "@/server/services/audit.service";

export async function getActiveCatalogTree() {
  return listActiveCategoriesTree();
}

export async function getDynamicFormSchemaForCategory(
  categoryId: string,
  subcategoryId?: string | null,
) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, isActive: true },
    select: { id: true, parentId: true, name: true },
  });

  if (!category) {
    throw new NotFoundError("دسته‌بندی انتخاب‌شده یافت نشد یا غیرفعال است.");
  }

  if (subcategoryId) {
    const sub = await prisma.category.findFirst({
      where: {
        id: subcategoryId,
        parentId: categoryId,
        isActive: true,
      },
      select: { id: true },
    });
    if (!sub) {
      throw new ValidationError("زیردسته انتخاب‌شده متعلق به این دسته‌بندی نیست.");
    }
  }

  const attributes = await findActiveCategoryAttributes(
    categoryId,
    subcategoryId,
  );

  return {
    category,
    attributes,
  };
}

export async function listAllCategoriesForAdmin(auth: AuthContext) {
  requirePermission(auth, "catalog.manage");
  return prisma.category.findMany({
    where: { parentId: null },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    include: {
      attributes: {
        orderBy: { displayOrder: "asc" },
        include: { options: { orderBy: { displayOrder: "asc" } } },
      },
      children: {
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        include: {
          attributes: {
            orderBy: { displayOrder: "asc" },
            include: { options: { orderBy: { displayOrder: "asc" } } },
          },
        },
      },
    },
  });
}

export async function createCategory(auth: AuthContext, rawInput: unknown) {
  requirePermission(auth, "catalog.manage");
  const input = createCategorySchema.parse(rawInput);

  const existingSlug = await prisma.category.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (existingSlug) {
    throw new ConflictError("دسته‌بندی با این شناسه یکتا (Slug) از قبل وجود دارد.");
  }

  if (input.parentId) {
    const parent = await prisma.category.findUnique({
      where: { id: input.parentId },
      select: { id: true, parentId: true },
    });
    if (!parent) {
      throw new NotFoundError("دسته‌بندی والد یافت نشد.");
    }
    if (parent.parentId) {
      throw new ValidationError("ایجاد زیردسته در بیش از یک سطح پشتیبانی نمی‌شود.");
    }
  }

  const created = await prisma.category.create({
    data: {
      parentId: input.parentId ?? null,
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      iconName: input.iconName ?? null,
      displayOrder: input.displayOrder,
      isActive: input.isActive,
    },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "catalog.category_created",
    entityType: "Category",
    entityId: created.id,
    afterJson: { slug: created.slug, name: created.name, parentId: created.parentId },
  });

  return created;
}

export async function updateCategory(
  auth: AuthContext,
  categoryId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "catalog.manage");
  const input = updateCategorySchema.parse(rawInput);

  const existing = await prisma.category.findUnique({
    where: { id: categoryId },
  });
  if (!existing) {
    throw new NotFoundError("دسته‌بندی یافت نشد.");
  }

  if (input.slug && input.slug !== existing.slug) {
    const conflict = await prisma.category.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictError("این Slug قبلاً ثبت شده است.");
    }
  }

  const updated = await prisma.category.update({
    where: { id: categoryId },
    data: {
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.iconName !== undefined ? { iconName: input.iconName } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "catalog.category_updated",
    entityType: "Category",
    entityId: updated.id,
    beforeJson: { name: existing.name, isActive: existing.isActive },
    afterJson: { name: updated.name, isActive: updated.isActive },
  });

  return updated;
}

export async function createCategoryAttribute(
  auth: AuthContext,
  rawInput: unknown,
) {
  requirePermission(auth, "catalog.manage");
  const input = createAttributeSchema.parse(rawInput);

  const category = await prisma.category.findUnique({
    where: { id: input.categoryId },
    select: { id: true },
  });
  if (!category) {
    throw new NotFoundError("دسته‌بندی یافت نشد.");
  }

  const existingKey = await prisma.categoryAttribute.findUnique({
    where: {
      categoryId_key: { categoryId: input.categoryId, key: input.key },
    },
    select: { id: true },
  });
  if (existingKey) {
    throw new ConflictError("فیلدی با این شناسه در این دسته‌بندی وجود دارد.");
  }

  const created = await prisma.categoryAttribute.create({
    data: {
      categoryId: input.categoryId,
      key: input.key,
      title: input.title,
      description: input.description ?? null,
      fieldType: input.fieldType,
      isRequired: input.isRequired,
      displayOrder: input.displayOrder,
      isActive: input.isActive,
      importanceWeight: input.importanceWeight,
      validationConfig: input.validationConfig
        ? (input.validationConfig as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      defaultValue:
        input.defaultValue !== undefined && input.defaultValue !== null
          ? (input.defaultValue as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      options:
        input.options.length > 0
          ? {
              create: input.options.map((opt) => ({
                value: opt.value,
                label: opt.label,
                displayOrder: opt.displayOrder,
                isActive: opt.isActive,
              })),
            }
          : undefined,
    },
    include: { options: { orderBy: { displayOrder: "asc" } } },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "catalog.attribute_created",
    entityType: "CategoryAttribute",
    entityId: created.id,
    afterJson: { key: created.key, fieldType: created.fieldType },
  });

  return created;
}

export async function updateCategoryAttribute(
  auth: AuthContext,
  attributeId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "catalog.manage");
  const input = updateAttributeSchema.parse(rawInput);

  const existing = await prisma.categoryAttribute.findUnique({
    where: { id: attributeId },
  });
  if (!existing) {
    throw new NotFoundError("فیلد موردنظر یافت نشد.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.options) {
      await tx.attributeOption.deleteMany({
        where: { attributeId },
      });
    }

    return tx.categoryAttribute.update({
      where: { id: attributeId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.fieldType !== undefined ? { fieldType: input.fieldType } : {}),
        ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.importanceWeight !== undefined
          ? { importanceWeight: input.importanceWeight }
          : {}),
        ...(input.validationConfig !== undefined
          ? {
              validationConfig: input.validationConfig
                ? (input.validationConfig as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            }
          : {}),
        ...(input.defaultValue !== undefined
          ? {
              defaultValue:
                input.defaultValue !== null
                  ? (input.defaultValue as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
            }
          : {}),
        ...(input.options
          ? {
              options: {
                create: input.options.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                  displayOrder: opt.displayOrder,
                  isActive: opt.isActive,
                })),
              },
            }
          : {}),
      },
      include: { options: { orderBy: { displayOrder: "asc" } } },
    });
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "catalog.attribute_updated",
    entityType: "CategoryAttribute",
    entityId: updated.id,
  });

  return updated;
}
