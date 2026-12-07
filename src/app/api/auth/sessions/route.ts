import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import {
  getUserSessions,
  revokeAllOtherUserSessions,
} from "@/server/services/auth.service";

export async function GET() {
  try {
    const auth = await requireAuthContext();
    const sessions = await getUserSessions(auth.userId);
    return NextResponse.json({
      currentSessionId: auth.sessionId,
      sessions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const revokedCount = await revokeAllOtherUserSessions(
      auth.userId,
      auth.sessionId,
    );
    return NextResponse.json({ revokedCount });
  } catch (error) {
    return handleApiError(error);
  }
}
