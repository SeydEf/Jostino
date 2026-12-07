import { DeliveryMethod } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { calculateOfferMatchScore } from "@/modules/offers/match-score";

describe("Match Score Engine", () => {
  it("computes deterministic weighted match score from attributes, budget, delivery, and deadline", () => {
    const now = new Date("2026-12-01T10:00:00.000Z");
    const deadlineAt = new Date("2026-12-10T10:00:00.000Z");

    const fullMatch = calculateOfferMatchScore({
      attributes: [
        { key: "brand", title: "برند", importanceWeight: 5 },
        { key: "warranty", title: "گارانتی", importanceWeight: 3 },
      ],
      attributeMatches: {
        brand: "EXACT",
        warranty: "EXACT",
      },
      budgetMaxRial: 100000000n,
      sellingPriceRial: 95000000n,
      preferredDelivery: DeliveryMethod.SHIPPING,
      allowedDeliveryMethods: [DeliveryMethod.SHIPPING, DeliveryMethod.PICKUP],
      deadlineAt,
      leadTimeDays: 4,
      now,
    });

    expect(fullMatch.score).toBe(100);
    expect(fullMatch.breakdown).toHaveLength(5);

    const partialMatch = calculateOfferMatchScore({
      attributes: [
        { key: "brand", title: "برند", importanceWeight: 5 },
        { key: "warranty", title: "گارانتی", importanceWeight: 3 },
      ],
      attributeMatches: {
        brand: "MISMATCH", // 0/5
        warranty: "PARTIAL", // 1.5/3
      },
      budgetMaxRial: 100000000n,
      sellingPriceRial: 110000000n, // +10% over budget -> partial (2/4)
      preferredDelivery: DeliveryMethod.SHIPPING,
      allowedDeliveryMethods: [DeliveryMethod.PICKUP], // mismatch (0/2)
      deadlineAt,
      leadTimeDays: 15, // misses deadline (0/2)
      now,
    });

    // Total weights: 5 + 3 + 4 + 2 + 2 = 16; earned: 0 + 1.5 + 2 + 0 + 0 = 3.5 -> 22%
    expect(partialMatch.score).toBe(22);
  });
});
