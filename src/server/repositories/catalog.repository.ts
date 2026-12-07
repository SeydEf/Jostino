import { prisma } from "@/lib/db/prisma";
import type {
  AttributeValidationConfig,
  CategoryTreeDTO,
  DynamicAttributeDTO,
} from "@/modules/catalog/types";

export async function listActiveCategoriesTree(): Promise<CategoryTreeDTO[]> {
  const categories = await prisma.category.findMany({
    where: { parentId: null, isActive: true },
    orderBy: { displayOrder: "asc" },
    include: {
      children: {
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          displayOrder: true,
        },
      },
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    iconName: cat.iconName,
    displayOrder: cat.displayOrder,
    children: cat.children,
  }));
}

export async function findActiveCategoryAttributes(
  categoryId: string,
  subcategoryId?: string | null,
): Promise<DynamicAttributeDTO[]> {
  const categoryIds = subcategoryId ? [categoryId, subcategoryId] : [categoryId];

  const rows = await prisma.categoryAttribute.findMany({
    where: {
      categoryId: { in: categoryIds },
      isActive: true,
    },
    orderBy: [{ displayOrder: "asc" }],
    include: {
      options: {
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          value: true,
          label: true,
          displayOrder: true,
        },
      },
    },
  });

  // Merge parent + subcategory attributes by key; subcategory overrides parent key if duplicated
  const byKey = new Map<string, DynamicAttributeDTO>();
  for (const r of rows) {
    const dto: DynamicAttributeDTO = {
      id: r.id,
      categoryId: r.categoryId,
      key: r.key,
      title: r.title,
      description: r.description,
      fieldType: r.fieldType,
      isRequired: r.isRequired,
      displayOrder: r.displayOrder,
      importanceWeight: r.importanceWeight,
      validationConfig:
        (r.validationConfig as AttributeValidationConfig | null) ?? null,
      defaultValue: r.defaultValue ?? null,
      options: r.options,
    };

    const existing = byKey.get(r.key);
    if (!existing || r.categoryId === subcategoryId) {
      byKey.set(r.key, dto);
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
}
