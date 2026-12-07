import { toEnglishDigits, toPersianDigits } from "@/lib/utils/digits";
import { ValidationError } from "@/lib/utils/errors";

export const RIALS_PER_TOMAN = 10n;

/**
 * Converts a Toman amount (integer string, number, or bigint) into Rials (BigInt).
 * Rejects decimals or negative values to guarantee lossless financial math.
 */
export function tomanToRial(toman: number | string | bigint): bigint {
  if (typeof toman === "bigint") {
    if (toman < 0n) {
      throw new ValidationError("مبلغ نمی‌تواند منفی باشد.");
    }
    return toman * RIALS_PER_TOMAN;
  }

  if (typeof toman === "number") {
    if (!Number.isFinite(toman) || !Number.isInteger(toman) || toman < 0) {
      throw new ValidationError("مبلغ تومان باید یک عدد صحیح نامنفی باشد.");
    }
    return BigInt(toman) * RIALS_PER_TOMAN;
  }

  const normalized = toEnglishDigits(toman).replace(/[\s,٬_]/g, "").trim();
  if (!/^[0-9]+$/.test(normalized)) {
    throw new ValidationError("فرمت مبلغ تومان نامعتبر است.");
  }

  return BigInt(normalized) * RIALS_PER_TOMAN;
}

/**
 * Converts Rials (BigInt) to whole Tomans (rounded down if non-multiple of 10).
 */
export function rialToTomanBigInt(rial: bigint): bigint {
  return rial / RIALS_PER_TOMAN;
}

export function rialToTomanNumber(rial: bigint): number {
  const toman = rialToTomanBigInt(rial);
  if (toman > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new ValidationError("مبلغ خارج از محدوده قابل نمایش عددی است.");
  }
  return Number(toman);
}

/**
 * Formats an integer Rial amount as Iranian Toman for UI display.
 */
export function formatToman(
  rial: bigint | number,
  options: { withUnit?: boolean; persianDigits?: boolean } = {},
): string {
  const { withUnit = true, persianDigits = true } = options;
  const rialBigInt = typeof rial === "bigint" ? rial : BigInt(Math.trunc(rial));
  const isNegative = rialBigInt < 0n;
  const absToman = (isNegative ? -rialBigInt : rialBigInt) / RIALS_PER_TOMAN;

  const formattedNumber = absToman
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "٬");

  const signed = isNegative ? `-${formattedNumber}` : formattedNumber;
  const localized = persianDigits ? toPersianDigits(signed) : signed;

  return withUnit ? `${localized} تومان` : localized;
}

export function formatRial(
  rial: bigint | number,
  options: { withUnit?: boolean; persianDigits?: boolean } = {},
): string {
  const { withUnit = true, persianDigits = true } = options;
  const rialBigInt = typeof rial === "bigint" ? rial : BigInt(Math.trunc(rial));
  const isNegative = rialBigInt < 0n;
  const absRial = isNegative ? -rialBigInt : rialBigInt;
  const formattedNumber = absRial
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  const signed = isNegative ? `-${formattedNumber}` : formattedNumber;
  const localized = persianDigits ? toPersianDigits(signed) : signed;

  return withUnit ? `${localized} ریال` : localized;
}

/**
 * Computes percentage of a Rial amount rounded to nearest 10 Rials (1 Toman).
 */
export function computeDepositRial(totalRial: bigint, percent: number): bigint {
  if (!Number.isInteger(percent) || percent <= 0 || percent >= 100) {
    throw new ValidationError("درصد بیعانه باید عددی صحیح بین ۱ تا ۹۹ باشد.");
  }
  if (totalRial <= 0n) {
    throw new ValidationError("مبلغ کل باید بزرگ‌تر از صفر باشد.");
  }
  const raw = (totalRial * BigInt(percent)) / 100n;
  // Align to whole Tomans (multiple of 10 Rials)
  return (raw / RIALS_PER_TOMAN) * RIALS_PER_TOMAN;
}

export function calculateEstimatedProfitRial(
  sellingPriceRial: bigint,
  purchasePriceRial: bigint,
  ancillaryCostsRial: bigint = 0n,
): bigint {
  return sellingPriceRial - purchasePriceRial - ancillaryCostsRial;
}
