import type { AttributeFieldType } from "@prisma/client";

export interface AttributeValidationConfig {
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  minItems?: number;
  maxItems?: number;
  maxFiles?: number;
  unit?: string;
}

export interface AttributeOptionDTO {
  id: string;
  value: string;
  label: string;
  displayOrder: number;
}

export interface DynamicAttributeDTO {
  id: string;
  categoryId: string;
  key: string;
  title: string;
  description: string | null;
  fieldType: AttributeFieldType;
  isRequired: boolean;
  displayOrder: number;
  importanceWeight: number;
  validationConfig: AttributeValidationConfig | null;
  defaultValue: unknown;
  options: AttributeOptionDTO[];
}

export interface CategoryTreeDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  iconName: string | null;
  displayOrder: number;
  children: Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    displayOrder: number;
  }>;
}
