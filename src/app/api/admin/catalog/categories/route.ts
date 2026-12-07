import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import {
  createCategory,
  listAllCategoriesForAdmin,
} from "@/server/services/catalog.service";

export async function GET() {
  try {
    const auth = await requireAuthContext();
    const categories = await listAllCategoriesForAdmin(auth);
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const body = await request.json();
    const category = await createCategory(auth, body);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
