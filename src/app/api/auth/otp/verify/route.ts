import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  getRequestMetadata,
  handleApiError,
} from "@/lib/auth/http";
import { setSessionCookie } from "@/lib/auth/session";
import { verifyOtpSchema } from "@/modules/auth/schemas";
import { verifyOtpAndCreateSession } from "@/server/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const { phone, code, deviceLabel } = verifyOtpSchema.parse(body);
    const { ipAddress, userAgent } = getRequestMetadata(request);

    const result = await verifyOtpAndCreateSession({
      phone,
      code,
      deviceLabel,
      ipAddress,
      userAgent,
    });

    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json({
      user: {
        id: result.auth.userId,
        phone: result.auth.phone,
        fullName: result.auth.fullName,
        roles: result.auth.roles,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
