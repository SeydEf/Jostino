import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { rialToTomanNumber } from "@/lib/money";
import { createOfferForRequest } from "@/server/services/offer.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json();
    const offer = await createOfferForRequest(auth, id, body);

    return NextResponse.json(
      {
        offer: {
          ...offer,
          purchasePriceRial: offer.purchasePriceRial.toString(),
          ancillaryCostsRial: offer.ancillaryCostsRial.toString(),
          estimatedProfitRial: offer.estimatedProfitRial.toString(),
          sellingPriceRial: offer.sellingPriceRial.toString(),
          deliveryFeeRial: offer.deliveryFeeRial.toString(),
          depositAmountRial: offer.depositAmountRial?.toString() ?? null,
          sellingPriceToman: rialToTomanNumber(offer.sellingPriceRial),
          estimatedProfitToman: rialToTomanNumber(offer.estimatedProfitRial),
          items: offer.items.map((item) => ({
            ...item,
            unitPriceRial: item.unitPriceRial.toString(),
          })),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
