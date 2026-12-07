import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  getRequestMetadata,
  handleApiError,
} from "@/lib/auth/http";
import { sendOtpSchema } from "@/modules/auth/schemas";
import { requestOtp } from "@/server/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const { phone } = sendOtpSchema.parse(body);
    const { ipAddress, userAgent } = getRequestMetadata(request);

    const result = await requestOtp({ phone, ipAddress, userAgent });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
