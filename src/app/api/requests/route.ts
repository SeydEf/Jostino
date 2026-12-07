import { ProductRequestStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { serializeRequestSummary } from "@/modules/requests/serializer";
import {
  createProductRequest,
  getCustomerRequests,
} from "@/server/services/request.service";

export async function GET(request: Request) {
  try {
    const auth = await requireAuthContext();
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status");
    const statusFilter =
      statusParam &&
      Object.values(ProductRequestStatus).includes(
        statusParam as ProductRequestStatus,
      )
        ? (statusParam as ProductRequestStatus)
        : undefined;

    const requests = await getCustomerRequests(auth, statusFilter);
    return NextResponse.json({
      requests: requests.map(serializeRequestSummary),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const body = await request.json();
    const created = await createProductRequest(auth, body);
    return NextResponse.json(
      { request: serializeRequestSummary(created) },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
