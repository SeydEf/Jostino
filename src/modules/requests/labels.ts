import {
  DeadlineType,
  DeliveryMethod,
  ProductRequestStatus,
  PurchasePriority,
} from "@prisma/client";
import type { BadgeTone } from "@/components/ui/badge";

export const REQUEST_STATUS_META: Record<
  ProductRequestStatus,
  { label: string; tone: BadgeTone }
> = {
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
  SUBMITTED: { label: "ثبت‌شده", tone: "info" },
  UNDER_REVIEW: { label: "در حال بررسی", tone: "info" },
  NEEDS_INFORMATION: { label: "نیازمند اطلاعات تکمیلی", tone: "warning" },
  SOURCING: { label: "در حال تأمین کالا", tone: "info" },
  OFFERED: { label: "دارای پیشنهاد", tone: "success" },
  ACCEPTED: { label: "پیشنهاد انتخاب‌شده", tone: "success" },
  PAYMENT_PENDING: { label: "در انتظار پرداخت", tone: "warning" },
  CONVERTED_TO_ORDER: { label: "تبدیل به سفارش", tone: "success" },
  UNSUCCESSFUL: { label: "ناموفق", tone: "danger" },
  CANCELLED: { label: "لغوشده", tone: "danger" },
  EXPIRED: { label: "منقضی‌شده", tone: "danger" },
  CLOSED: { label: "بسته‌شده", tone: "neutral" },
};

export const PURCHASE_PRIORITY_META: Record<
  PurchasePriority,
  { label: string; description: string }
> = {
  ECONOMIC: {
    label: "اقتصادی",
    description: "قیمت پایین‌تر اولویت اصلی است",
  },
  BALANCED: {
    label: "متعادل",
    description: "تعادل مناسب بین قیمت و کیفیت",
  },
  QUALITY: {
    label: "کیفیت و اصالت",
    description: "کیفیت بالا و اصالت کالا اولویت دارد",
  },
  BEST_AVAILABLE: {
    label: "بهترین گزینه موجود",
    description: "بهترین و سریع‌ترین گزینه قابل تأمین",
  },
};

export const DEADLINE_TYPE_LABELS: Record<DeadlineType, string> = {
  FIXED_DATE: "تا تاریخ مشخص",
  OPEN_ENDED: "باز تا تعیین تکلیف تیم تأمین",
};

export const DELIVERY_METHOD_LABELS: Record<DeliveryMethod, string> = {
  SHIPPING: "ارسال پستی / پیک",
  PICKUP: "تحویل حضوری",
};
