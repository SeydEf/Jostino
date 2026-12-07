import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { getUserProfile, updateUserProfile } from "@/server/services/user.service";

export async function GET() {
  try {
    const auth = await requireAuthContext();
    const profile = await getUserProfile(auth.userId);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const body = await request.json();
    const profile = await updateUserProfile(auth, body);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
