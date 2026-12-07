const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"] as const;

export function toEnglishDigits(input: string): string {
  let result = input;
  for (let i = 0; i < 10; i++) {
    const p = PERSIAN_DIGITS[i]!;
    const a = ARABIC_DIGITS[i]!;
    result = result.replaceAll(p, String(i)).replaceAll(a, String(i));
  }
  return result;
}

export function toPersianDigits(input: string | number | bigint): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}
