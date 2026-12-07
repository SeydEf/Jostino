import { z } from "zod";
import { toEnglishDigits } from "@/lib/utils/digits";

const IRAN_MOBILE_REGEX = /^09[0-9]{9}$/;
const IRAN_POSTAL_CODE_REGEX = /^[0-9]{10}$/;
const OTP_CODE_REGEX = /^[0-9]{6}$/;

/**
 * Normalizes Iranian mobile numbers (+989..., 00989..., 989..., 9..., 09...)
 * including Persian/Arabic digits into canonical 09xxxxxxxxx format.
 * Returns null if invalid.
 */
export function normalizeIranianMobile(raw: string): string | null {
  const cleaned = toEnglishDigits(raw)
    .replace(/[\s\-().+]/g, "")
    .trim();

  let candidate = cleaned;
  if (candidate.startsWith("0098")) {
    candidate = `0${candidate.slice(4)}`;
  } else if (candidate.startsWith("98") && candidate.length === 12) {
    candidate = `0${candidate.slice(2)}`;
  } else if (candidate.startsWith("9") && candidate.length === 10) {
    candidate = `0${candidate}`;
  }

  return IRAN_MOBILE_REGEX.test(candidate) ? candidate : null;
}

export function isValidIranianNationalCode(raw: string): boolean {
  const code = toEnglishDigits(raw).trim();
  if (!/^[0-9]{10}$/.test(code)) {
    return false;
  }
  // Reject all identical digits (e.g. 0000000000, 1111111111)
  if (/^(\d)\1{9}$/.test(code)) {
    return false;
  }
  const check = Number(code[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(code[i]) * (10 - i);
  }
  const remainder = sum % 11;
  return remainder < 2 ? check === remainder : check === 11 - remainder;
}

export const iranianMobileSchema = z
  .string({ required_error: "شماره موبایل الزامی است." })
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeIranianMobile(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "شماره موبایل معتبر ایران وارد کنید (مثلاً 09123456789).",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const otpCodeSchema = z
  .string({ required_error: "کد تأیید الزامی است." })
  .trim()
  .transform((val, ctx) => {
    const normalized = toEnglishDigits(val).replace(/\s/g, "");
    if (!OTP_CODE_REGEX.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "کد تأیید باید ۶ رقم باشد.",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const iranianPostalCodeSchema = z
  .string({ required_error: "کد پستی الزامی است." })
  .trim()
  .transform((val, ctx) => {
    const normalized = toEnglishDigits(val).replace(/[\s-]/g, "");
    if (!IRAN_POSTAL_CODE_REGEX.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "کد پستی باید ۱۰ رقم باشد.",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const iranianNationalCodeSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const normalized = toEnglishDigits(val);
    if (!isValidIranianNationalCode(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "کد ملی معتبر نیست.",
      });
      return z.NEVER;
    }
    return normalized;
  });
