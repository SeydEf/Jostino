import { ProductRequestStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { serializeRequestSummary } from "@/modules/requests/serializer";
import { listAdminRequests } from "@/server/services/admin-request.service";

export async function GET(request: Request) {
  try {
    const auth = await requireAuthContext();
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status");
    const status =
      statusParam &&
      Object.values(ProductRequestStatus).includes(
        statusParam as ProductRequestStatus,
      )
        ? (statusParam as ProductRequestStatus)
        : undefined;

    const assignedToMe = url.searchParams.get("assignedToMe") === "true";
    const sortByParam = url.searchParams.get("sortBy");
    const sortBy =
      sortByParam === "priority" || sortByParam === "deadline"
        ? sortByParam
        : "newest";

    const requests = await listAdminRequests(auth, {
      search: url.searchParams.get("search") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
      status,
      assignedToId: assignedToMe
        ? auth.userId
        : (url.searchParams.get("assignedToId") ?? undefined),
      dateFrom: url.searchParams.get("dateFrom") ?? undefined,
      dateTo: url.searchParams.get("dateTo") ?? undefined,
      sortBy,
    });

    return NextResponse.json({
      requests: requests.map(serializeRequestSummary),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
