"use client";

import * as React from "react";
import { OfferCondition, OfferPaymentMode, OfferStatus } from "@prisma/client";
import { CheckCircle2, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { formatToman } from "@/lib/money";
import { toPersianDigits } from "@/lib/utils/digits";
import { isExpired } from "@/lib/date";
import {
  OFFER_CONDITION_LABELS,
  OFFER_PAYMENT_MODE_LABELS,
  OFFER_STATUS_META,
} from "@/modules/offers/labels";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { JalaliDate } from "@/components/shared/jalali-date";

export interface CustomerOfferDTO {
  id: string;
  requestId: string;
  title: string;
  brand: string | null;
  model: string | null;
  condition: string;
  authenticityNote: string | null;
  differenceNote: string | null;
  warrantyInfo: string | null;
  matchScore: number;
  sellingPriceRial: string;
  deliveryFeeRial: string;
  totalWithDeliveryRial: string;
  leadTimeDays: number;
  expiresAt: string;
  paymentMode: string;
  depositPercent: number | null;
  depositAmountRial: string | null;
  status: string;
  attachments: Array<{
    id: string;
    fileId: string;
    originalName: string;
    mimeType: string;
    url: string;
  }>;
}

export function OfferComparison({
  offers,
  actionSlot,
}: {
  offers: CustomerOfferDTO[];
  actionSlot?: (offer: CustomerOfferDTO) => React.ReactNode;
}) {
  if (offers.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          مقایسه پیشنهادهای ارائه‌شده ({toPersianDigits(offers.length)})
        </h2>
        <span className="text-[11px] text-[var(--text-muted)] md:hidden">
          برای مقایسه به چپ بکشید
        </span>
      </div>

      {/* Mobile Swipeable Cards */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:hidden">
        {offers.map((offer) => {
          const expired = isExpired(new Date(offer.expiresAt));
          const statusMeta =
            OFFER_STATUS_META[offer.status as OfferStatus] ??
            OFFER_STATUS_META.SENT;
          const conditionLabel =
            OFFER_CONDITION_LABELS[offer.condition as OfferCondition] ??
            offer.condition;
          const paymentLabel =
            OFFER_PAYMENT_MODE_LABELS[offer.paymentMode as OfferPaymentMode] ??
            offer.paymentMode;
          const imageAtt = offer.attachments.find((a) =>
            a.mimeType.startsWith("image/"),
          );

          return (
            <Card
              key={offer.id}
              className="w-[85vw] max-w-xs shrink-0 snap-center overflow-hidden"
            >
              {imageAtt && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageAtt.url}
                  alt={offer.title}
                  className="h-36 w-full border-b border-[var(--border-hairline)] object-cover"
                />
              )}
              <CardHeader className="py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold">{offer.title}</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {offer.brand ?? "—"} {offer.model ?? ""}
                  </p>
                </div>
                <Badge tone="info">
                  <Sparkles className="h-3 w-3" />
                  {toPersianDigits(Math.round(offer.matchScore))}٪
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <Badge tone={expired ? "danger" : statusMeta.tone}>
                    {expired ? "منقضی‌شده" : statusMeta.label}
                  </Badge>
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {conditionLabel}
                  </span>
                </div>

                <div className="rounded-xl bg-[#eaf4fc] p-2.5">
                  <p className="text-[11px] text-[#1d6fb3]">قیمت نهایی کالا</p>
                  <p className="mt-0.5 text-base font-bold text-[#1d6fb3] tabular-nums-fa">
                    {formatToman(BigInt(offer.sellingPriceRial))}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    هزینه ارسال:{" "}
                    {BigInt(offer.deliveryFeeRial) === 0n
                      ? "رایگان / پس‌کرایه"
                      : formatToman(BigInt(offer.deliveryFeeRial))}
                  </p>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">زمان تأمین:</span>
                    <span className="font-medium">
                      {toPersianDigits(offer.leadTimeDays)} روز کاری
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">گارانتی:</span>
                    <span className="font-medium">
                      {offer.warrantyInfo ?? "ندارد / طبق توافق"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">روش پرداخت:</span>
                    <span className="font-medium">{paymentLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">اعتبار تا:</span>
                    <JalaliDate value={offer.expiresAt} />
                  </div>
                </div>

                {offer.differenceNote && (
                  <p className="rounded-xl bg-slate-50 p-2 text-[11px] text-[var(--text-secondary)]">
                    {offer.differenceNote}
                  </p>
                )}

                {actionSlot && <div className="pt-1">{actionSlot(offer)}</div>}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Desktop Comparison Table */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-slate-50">
              <tr>
                <th className="w-40 px-4 py-3 font-semibold text-[var(--text-secondary)]">
                  شاخص مقایسه
                </th>
                {offers.map((offer) => (
                  <th key={offer.id} className="min-w-52 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)]">
                        {offer.title}
                      </span>
                      <Badge tone="info">
                        {toPersianDigits(Math.round(offer.matchScore))}٪ تطابق
                      </Badge>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  قیمت نهایی
                </td>
                {offers.map((offer) => (
                  <td
                    key={offer.id}
                    className="px-4 py-3 text-sm font-bold text-[#2481cc] tabular-nums-fa"
                  >
                    {formatToman(BigInt(offer.sellingPriceRial))}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  برند و مدل
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    {offer.brand || offer.model
                      ? `${offer.brand ?? ""} ${offer.model ?? ""}`.trim()
                      : "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  کیفیت و اصالت
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {OFFER_CONDITION_LABELS[
                        offer.condition as OfferCondition
                      ] ?? offer.condition}
                    </span>
                    {offer.authenticityNote && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {offer.authenticityNote}
                      </p>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  زمان تأمین
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      {toPersianDigits(offer.leadTimeDays)} روز کاری
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  شرایط گارانتی
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#2481cc]" />
                      {offer.warrantyInfo ?? "ندارد"}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  هزینه ارسال
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3 tabular-nums-fa">
                    {BigInt(offer.deliveryFeeRial) === 0n
                      ? "رایگان / پس‌کرایه"
                      : formatToman(BigInt(offer.deliveryFeeRial))}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  شرایط پرداخت
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    {OFFER_PAYMENT_MODE_LABELS[
                      offer.paymentMode as OfferPaymentMode
                    ] ?? offer.paymentMode}
                    {offer.depositPercent ? (
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        بیعانه {toPersianDigits(offer.depositPercent)}٪
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  تفاوت‌ها و توضیحات
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3 text-[11px]">
                    {offer.differenceNote ?? "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                  اعتبار پیشنهاد
                </td>
                {offers.map((offer) => (
                  <td key={offer.id} className="px-4 py-3">
                    <JalaliDate value={offer.expiresAt} />
                  </td>
                ))}
              </tr>
              {actionSlot && (
                <tr>
                  <td className="px-4 py-3 font-medium text-[var(--text-muted)]">
                    انتخاب
                  </td>
                  {offers.map((offer) => (
                    <td key={offer.id} className="px-4 py-3">
                      {actionSlot(offer)}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
