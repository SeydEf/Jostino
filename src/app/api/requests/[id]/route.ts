import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { serializeRequestSummary } from "@/modules/requests/serializer";
import { getAuthorizedRequestDetail } from "@/server/services/request.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const detail = await getAuthorizedRequestDetail(auth, id);
    return NextResponse.json({ request: serializeRequestSummary(detail) });
  } catch (error) {
    return handleApiError(error);
  }
}
