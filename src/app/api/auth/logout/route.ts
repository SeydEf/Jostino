import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { clearSessionCookie, getCurrentAuth } from "@/lib/auth/session";
import { revokeUserSession } from "@/server/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await getCurrentAuth();
    if (auth) {
      await revokeUserSession({
        sessionId: auth.sessionId,
        userId: auth.userId,
      });
    }
    await clearSessionCookie();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
