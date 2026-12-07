import { toPersianDigits } from "@/lib/utils/digits";

export const IRAN_TIMEZONE = "Asia/Tehran";

const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: IRAN_TIMEZONE,
  year: "numeric",
  month: "long",
  day: "numeric",
});

const numericDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: IRAN_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: IRAN_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Formats a UTC Date into a Jalali (Solar Hijri) string in Asia/Tehran timezone.
 */
export function formatJalaliDate(
  value: Date | string,
  options: { numeric?: boolean } = {},
): string {
  const date = toDate(value);
  return options.numeric
    ? numericDateFormatter.format(date)
    : dateFormatter.format(date);
}

export function formatJalaliDateTime(
  value: Date | string,
  options: { numeric?: boolean } = {},
): string {
  const date = toDate(value);
  const d = formatJalaliDate(date, options);
  const t = timeFormatter.format(date);
  return `${d}، ساعت ${t}`;
}

export function formatRelativeTimeFa(
  value: Date | string,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const isFuture = diffSeconds > 0;
  const suffix = isFuture ? "دیگر" : "پیش";

  if (absSeconds < 60) {
    return isFuture ? "چند لحظه دیگر" : "لحظاتی پیش";
  }
  const minutes = Math.floor(absSeconds / 60);
  if (minutes < 60) {
    return `${toPersianDigits(minutes)} دقیقه ${suffix}`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${toPersianDigits(hours)} ساعت ${suffix}`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${toPersianDigits(days)} روز ${suffix}`;
  }
  return formatJalaliDate(date);
}

export function isDeadlineApproaching(
  deadlineAt: Date,
  now: Date = new Date(),
  thresholdHours = 48,
): boolean {
  const diffMs = deadlineAt.getTime() - now.getTime();
  return diffMs > 0 && diffMs <= thresholdHours * 3600 * 1000;
}

export function isExpired(targetAt: Date, now: Date = new Date()): boolean {
  return targetAt.getTime() <= now.getTime();
}
