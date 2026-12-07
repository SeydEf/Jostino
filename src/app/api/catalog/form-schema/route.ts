import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { ValidationError } from "@/lib/utils/errors";
import { getDynamicFormSchemaForCategory } from "@/server/services/catalog.service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const categoryId = url.searchParams.get("categoryId");
    const subcategoryId = url.searchParams.get("subcategoryId");

    if (!categoryId) {
      throw new ValidationError("شناسه دسته‌بندی الزامی است.");
    }

    const schema = await getDynamicFormSchemaForCategory(
      categoryId,
      subcategoryId,
    );
    return NextResponse.json(schema);
  } catch (error) {
    return handleApiError(error);
  }
}
