import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { updateUserRoles } from "@/server/services/user.service";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json();
    const roles = await updateUserRoles(auth, id, body);
    return NextResponse.json({ roles });
  } catch (error) {
    return handleApiError(error);
  }
}
