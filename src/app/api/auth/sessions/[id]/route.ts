import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { clearSessionCookie, requireAuthContext } from "@/lib/auth/session";
import { revokeUserSession } from "@/server/services/auth.service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;

    await revokeUserSession({
      sessionId: id,
      userId: auth.userId,
    });

    if (id === auth.sessionId) {
      await clearSessionCookie();
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
