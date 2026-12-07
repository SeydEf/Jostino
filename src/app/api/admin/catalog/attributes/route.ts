import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { createCategoryAttribute } from "@/server/services/catalog.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const body = await request.json();
    const attribute = await createCategoryAttribute(auth, body);
    return NextResponse.json({ attribute }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
