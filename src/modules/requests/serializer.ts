import { rialToTomanNumber } from "@/lib/money";

export function serializeRequestSummary<
  T extends {
    budgetMinRial: bigint | null;
    budgetMaxRial: bigint | null;
  },
>(req: T) {
  return {
    ...req,
    budgetMinRial: req.budgetMinRial?.toString() ?? null,
    budgetMaxRial: req.budgetMaxRial?.toString() ?? null,
    budgetMinToman:
      req.budgetMinRial !== null ? rialToTomanNumber(req.budgetMinRial) : null,
    budgetMaxToman:
      req.budgetMaxRial !== null ? rialToTomanNumber(req.budgetMaxRial) : null,
  };
}
