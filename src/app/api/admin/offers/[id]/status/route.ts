import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import {
  publishDraftOffer,
  withdrawOffer,
} from "@/server/services/offer.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const action = body?.action;

    const updated =
      action === "withdraw"
        ? await withdrawOffer(auth, id)
        : await publishDraftOffer(auth, id);

    return NextResponse.json({
      offer: { id: updated.id, status: updated.status },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
