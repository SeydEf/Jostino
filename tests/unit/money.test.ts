import { describe, expect, it } from "vitest";
import {
  calculateEstimatedProfitRial,
  computeDepositRial,
  formatRial,
  formatToman,
  rialToTomanBigInt,
  tomanToRial,
} from "@/lib/money";

describe("money utilities (Rial storage / Toman display)", () => {
  it("converts Toman inputs (number, bigint, Persian string) to Rials accurately", () => {
    expect(tomanToRial(150000)).toBe(1500000n);
    expect(tomanToRial(2500n)).toBe(25000n);
    expect(tomanToRial("۱٬۲۵۰٬۰۰۰")).toBe(12500000n);
    expect(tomanToRial("0")).toBe(0n);
  });

  it("rejects negative or fractional Toman values", () => {
    expect(() => tomanToRial(-100)).toThrow();
    expect(() => tomanToRial(10.5)).toThrow();
    expect(() => tomanToRial("12abc")).toThrow();
  });

  it("formats Rials as Toman and Rial with Persian digits", () => {
    expect(rialToTomanBigInt(12500000n)).toBe(1250000n);
    expect(formatToman(12500000n)).toBe("۱٬۲۵۰٬۰۰۰ تومان");
    expect(formatToman(12500000n, { withUnit: false })).toBe("۱٬۲۵۰٬۰۰۰");
    expect(formatRial(12500000n)).toBe("۱۲٬۵۰۰٬۰۰۰ ریال");
  });

  it("computes deposit rounded to whole Tomans and calculates profit", () => {
    // 30% of 1,000,050 Rials -> 300,015 -> aligned to 300,010 Rials
    expect(computeDepositRial(1000050n, 30)).toBe(300010n);
    expect(computeDepositRial(10000000n, 25)).toBe(2500000n);
    expect(() => computeDepositRial(1000000n, 100)).toThrow();

    expect(
      calculateEstimatedProfitRial(15000000n, 12000000n, 500000n),
    ).toBe(2500000n);
  });
});
