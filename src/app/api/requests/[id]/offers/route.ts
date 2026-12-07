import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { getCustomerOffersForRequest } from "@/server/services/offer.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const offers = await getCustomerOffersForRequest(auth, id);
    return NextResponse.json({ offers });
  } catch (error) {
    return handleApiError(error);
  }
}
