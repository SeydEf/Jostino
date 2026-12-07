import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { getActiveCatalogTree } from "@/server/services/catalog.service";

export async function GET() {
  try {
    const categories = await getActiveCatalogTree();
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}
