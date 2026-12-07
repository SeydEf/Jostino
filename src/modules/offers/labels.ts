import {
  OfferCondition,
  OfferPaymentMode,
  OfferStatus,
} from "@prisma/client";
import type { BadgeTone } from "@/components/ui/badge";

export const OFFER_CONDITION_LABELS: Record<OfferCondition, string> = {
  NEW_ORIGINAL: "نو و اورجینال",
  NEW_ALTERNATIVE: "نو - جایگزین اقتصادی",
  SIMILAR_BRAND: "مشابه از برند دیگر",
  USED: "کارکرده / استوک",
};

export const OFFER_STATUS_META: Record<
  OfferStatus,
  { label: string; tone: BadgeTone }
> = {
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
  SENT: { label: "ارسال‌شده", tone: "info" },
  VIEWED: { label: "مشاهده‌شده", tone: "info" },
  SELECTED: { label: "انتخاب‌شده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
  EXPIRED: { label: "منقضی‌شده", tone: "danger" },
  WITHDRAWN: { label: "لغو توسط تأمین‌کننده", tone: "neutral" },
};

export const OFFER_PAYMENT_MODE_LABELS: Record<OfferPaymentMode, string> = {
  FULL_ONLY: "پرداخت کامل الزامی",
  DEPOSIT_ALLOWED: "امکان پرداخت بیعانه",
};
