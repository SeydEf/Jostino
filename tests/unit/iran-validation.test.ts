import { describe, expect, it } from "vitest";
import {
  iranianMobileSchema,
  iranianPostalCodeSchema,
  isValidIranianNationalCode,
  normalizeIranianMobile,
  otpCodeSchema,
} from "@/lib/validation/iran";

describe("Iranian validation utilities", () => {
  it("normalizes all valid Iranian mobile formats to 09xxxxxxxxx", () => {
    expect(normalizeIranianMobile("09123456789")).toBe("09123456789");
    expect(normalizeIranianMobile("+98 912 345 6789")).toBe("09123456789");
    expect(normalizeIranianMobile("00989123456789")).toBe("09123456789");
    expect(normalizeIranianMobile("989123456789")).toBe("09123456789");
    expect(normalizeIranianMobile("9123456789")).toBe("09123456789");
    expect(normalizeIranianMobile("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
  });

  it("rejects invalid mobile numbers", () => {
    expect(normalizeIranianMobile("08123456789")).toBeNull();
    expect(normalizeIranianMobile("0912345678")).toBeNull();
    expect(iranianMobileSchema.safeParse("12345").success).toBe(false);
  });

  it("normalizes Persian OTP digits and validates 6-digit code", () => {
    expect(otpCodeSchema.parse("۱۲۳۴۵۶")).toBe("123456");
    expect(otpCodeSchema.safeParse("12345").success).toBe(false);
  });

  it("validates 10-digit Iranian postal codes", () => {
    expect(iranianPostalCodeSchema.parse("۱۴۱۵۵-۶۳۱۲۳")).toBe("1415563123");
    expect(iranianPostalCodeSchema.safeParse("12345").success).toBe(false);
  });

  it("validates Iranian national codes using checksum", () => {
    expect(isValidIranianNationalCode("0084575948")).toBe(true);
    expect(isValidIranianNationalCode("1111111111")).toBe(false);
    expect(isValidIranianNationalCode("0084575949")).toBe(false);
  });
});
