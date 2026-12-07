import { DeliveryMethod } from "@prisma/client";

export type AttributeMatchLevel = "EXACT" | "PARTIAL" | "MISMATCH";

export interface MatchCriterionInput {
  key: string;
  title: string;
  importanceWeight: number;
}

export interface MatchBreakdownItem {
  key: string;
  title: string;
  weight: number;
  level: AttributeMatchLevel;
  earned: number;
}

export interface MatchScoreResult {
  score: number;
  breakdown: MatchBreakdownItem[];
}

export function calculateOfferMatchScore(params: {
  attributes: MatchCriterionInput[];
  attributeMatches: Record<string, AttributeMatchLevel>;
  budgetMaxRial: bigint | null;
  sellingPriceRial: bigint;
  preferredDelivery: DeliveryMethod;
  allowedDeliveryMethods: DeliveryMethod[];
  deadlineAt: Date | null;
  leadTimeDays: number;
  now?: Date;
}): MatchScoreResult {
  const {
    attributes,
    attributeMatches,
    budgetMaxRial,
    sellingPriceRial,
    preferredDelivery,
    allowedDeliveryMethods,
    deadlineAt,
    leadTimeDays,
    now = new Date(),
  } = params;

  const breakdown: MatchBreakdownItem[] = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  // 1. Requested dynamic attributes weighted by importanceWeight (1..5)
  for (const attr of attributes) {
    const weight = Math.max(1, Math.min(5, attr.importanceWeight));
    const level: AttributeMatchLevel =
      attributeMatches[attr.key] ?? "EXACT";
    const factor =
      level === "EXACT" ? 1 : level === "PARTIAL" ? 0.5 : 0;
    const earned = weight * factor;

    totalWeight += weight;
    earnedWeight += earned;

    breakdown.push({
      key: attr.key,
      title: attr.title,
      weight,
      level,
      earned,
    });
  }

  // 2. Budget fit (weight 4 if customer provided a max budget)
  if (budgetMaxRial !== null && budgetMaxRial > 0n) {
    const budgetWeight = 4;
    let level: AttributeMatchLevel = "EXACT";
    let earned = budgetWeight;

    if (sellingPriceRial > budgetMaxRial) {
      const overRatio =
        Number(sellingPriceRial - budgetMaxRial) / Number(budgetMaxRial);
      if (overRatio <= 0.15) {
        level = "PARTIAL";
        earned = budgetWeight * 0.5;
      } else {
        level = "MISMATCH";
        earned = 0;
      }
    }

    totalWeight += budgetWeight;
    earnedWeight += earned;
    breakdown.push({
      key: "_budget",
      title: "تطابق با بودجه اعلامی",
      weight: budgetWeight,
      level,
      earned,
    });
  }

  // 3. Delivery method compatibility (weight 2)
  const deliveryWeight = 2;
  const deliveryMatched =
    allowedDeliveryMethods.length === 0 ||
    allowedDeliveryMethods.includes(preferredDelivery);
  totalWeight += deliveryWeight;
  earnedWeight += deliveryMatched ? deliveryWeight : 0;
  breakdown.push({
    key: "_delivery",
    title: "روش تحویل ترجیحی",
    weight: deliveryWeight,
    level: deliveryMatched ? "EXACT" : "MISMATCH",
    earned: deliveryMatched ? deliveryWeight : 0,
  });

  // 4. Deadline compatibility (weight 2 if fixed deadline)
  if (deadlineAt) {
    const deadlineWeight = 2;
    const estimatedReadyMs = now.getTime() + leadTimeDays * 86400 * 1000;
    const diffDays = (estimatedReadyMs - deadlineAt.getTime()) / (86400 * 1000);
    let level: AttributeMatchLevel = "EXACT";
    let earned = deadlineWeight;
    if (diffDays > 2) {
      level = "MISMATCH";
      earned = 0;
    } else if (diffDays > 0) {
      level = "PARTIAL";
      earned = deadlineWeight * 0.5;
    }

    totalWeight += deadlineWeight;
    earnedWeight += earned;
    breakdown.push({
      key: "_deadline",
      title: "زمان تأمین نسبت به مهلت",
      weight: deadlineWeight,
      level,
      earned,
    });
  }

  const score =
    totalWeight > 0
      ? Math.max(0, Math.min(100, Math.round((earnedWeight / totalWeight) * 100)))
      : 100;

  return { score, breakdown };
}
