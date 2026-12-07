import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { updateCategory } from "@/server/services/catalog.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json();
    const category = await updateCategory(auth, id, body);
    return NextResponse.json({ category });
  } catch (error) {
    return handleApiError(error);
  }
}
