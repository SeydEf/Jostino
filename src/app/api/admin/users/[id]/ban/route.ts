import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { toggleUserBan } from "@/server/services/user.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json();
    const user = await toggleUserBan(auth, id, body);
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
