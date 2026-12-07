import { describe, expect, it } from "vitest";
import {
  formatJalaliDate,
  formatJalaliDateTime,
  isDeadlineApproaching,
  isExpired,
} from "@/lib/date";

describe("Jalali date & Asia/Tehran formatting", () => {
  it("formats UTC timestamp in Jalali Asia/Tehran timezone", () => {
    // 2026-03-21T00:00:00Z is 1405/01/01 03:30 in Tehran
    const utcDate = new Date("2026-03-21T00:00:00.000Z");
    const numeric = formatJalaliDate(utcDate, { numeric: true });
    expect(numeric).toBe("۱۴۰۵/۰۱/۰۱");

    const withTime = formatJalaliDateTime(utcDate, { numeric: true });
    expect(withTime).toContain("۱۴۰۵/۰۱/۰۱");
    expect(withTime).toContain("۰۳:۳۰");
  });

  it("detects approaching deadlines and expirations accurately", () => {
    const now = new Date("2026-12-03T10:00:00.000Z");
    const in12Hours = new Date("2026-12-03T22:00:00.000Z");
    const in5Days = new Date("2026-12-08T10:00:00.000Z");
    const past = new Date("2026-12-03T09:59:00.000Z");

    expect(isDeadlineApproaching(in12Hours, now, 48)).toBe(true);
    expect(isDeadlineApproaching(in5Days, now, 48)).toBe(false);
    expect(isDeadlineApproaching(past, now, 48)).toBe(false);
    expect(isExpired(past, now)).toBe(true);
    expect(isExpired(in12Hours, now)).toBe(false);
  });
});
