import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { serializeRequestSummary } from "@/modules/requests/serializer";
import { cancelCustomerRequest } from "@/server/services/request.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" ? body.reason : undefined;
    const updated = await cancelCustomerRequest(auth, id, reason);
    return NextResponse.json({ request: serializeRequestSummary(updated) });
  } catch (error) {
    return handleApiError(error);
  }
}
