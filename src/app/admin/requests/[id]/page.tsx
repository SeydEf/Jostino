import { notFound } from "next/navigation";
import { RoleCode } from "@prisma/client";
import { requireAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { toPersianDigits } from "@/lib/utils/digits";
import {
  OFFER_CONDITION_LABELS,
  OFFER_PAYMENT_MODE_LABELS,
  OFFER_STATUS_META,
} from "@/modules/offers/labels";
import {
  PURCHASE_PRIORITY_META,
  REQUEST_STATUS_META,
} from "@/modules/requests/labels";
import { getAdminRequestDetail } from "@/server/services/admin-request.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { JalaliDate } from "@/components/shared/jalali-date";
import { PriceDisplay } from "@/components/shared/price-display";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { RequestManagementPanel } from "@/components/admin/request-management-panel";
import { CreateOfferForm } from "@/components/admin/create-offer-form";

export default async function AdminRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuthContext();
  const { id } = await params;

  let detail;
  try {
    detail = await getAdminRequestDetail(auth, id);
  } catch {
    notFound();
  }

  const specialistsRaw = await prisma.user.findMany({
    where: {
      isActive: true,
      isBanned: false,
      roles: {
        some: {
          role: {
            code: { in: [RoleCode.OPERATOR, RoleCode.ADMIN, RoleCode.SUPER_ADMIN] },
          },
        },
      },
    },
    select: { id: true, fullName: true, phone: true },
  });

  const specialists = specialistsRaw.map((sp) => ({
    id: sp.id,
    label: sp.fullName ? `${sp.fullName} (${sp.phone})` : sp.phone,
  }));

  const statusMeta = REQUEST_STATUS_META[detail.status];

  return (
    <>
      <TopAppBar
        title={detail.title}
        subtitle={`کد ${detail.requestCode} • مشتری: ${detail.user.fullName ?? detail.user.phone}`}
        backHref="/admin/requests"
      />

      <main className="mx-auto max-w-6xl space-y-4 p-4">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              <span className="text-xs text-[var(--text-muted)]">
                {detail.category.name}
                {detail.subcategory ? ` / ${detail.subcategory.name}` : ""}
              </span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              تعداد: {toPersianDigits(detail.quantity)} • اولویت:{" "}
              {PURCHASE_PRIORITY_META[detail.priority].label}
            </span>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {detail.description && (
              <p className="whitespace-pre-line text-sm text-[var(--text-primary)]">
                {detail.description}
              </p>
            )}
            <div className="flex flex-wrap gap-4 text-[var(--text-secondary)]">
              <span>موبایل مشتری: {toPersianDigits(detail.user.phone)}</span>
              {detail.budgetMaxRial !== null && (
                <span>
                  حداکثر بودجه: <PriceDisplay amountRial={detail.budgetMaxRial} />
                </span>
              )}
              {detail.deadlineAt && (
                <span>
                  مهلت: <JalaliDate value={detail.deadlineAt} withTime />
                </span>
              )}
            </div>
            {detail.attributeValues.length > 0 && (
              <div className="grid gap-2 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-3">
                {detail.attributeValues.map((av) => (
                  <div key={av.id} className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {av.attribute.title}
                    </p>
                    <p className="mt-0.5 font-semibold">
                      {String(av.valueJson)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <RequestManagementPanel
          requestId={detail.id}
          currentStatus={detail.status}
          currentSpecialistId={detail.assignedToId}
          specialists={specialists}
        />

        {/* Offers Section */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">
              پیشنهادهای ثبت‌شده ({toPersianDigits(detail.offers.length)})
            </h2>
            <CreateOfferForm
              requestId={detail.id}
              requestAttributes={detail.attributeValues.map((av) => ({
                key: av.attribute.key,
                title: av.attribute.title,
                importanceWeight: av.attribute.importanceWeight,
              }))}
            />
          </div>

          {detail.offers.map((offer) => {
            const oMeta = OFFER_STATUS_META[offer.status];
            return (
              <Card key={offer.id}>
                <CardHeader>
                  <div>
                    <p className="text-sm font-bold">{offer.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {OFFER_CONDITION_LABELS[offer.condition]}
                      {offer.brand ? ` • ${offer.brand}` : ""}
                      {offer.model ? ` ${offer.model}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="info">
                      تطابق {toPersianDigits(Math.round(offer.matchScore))}٪
                    </Badge>
                    <Badge tone={oMeta.tone}>{oMeta.label}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[var(--text-muted)]">قیمت خرید داخلی</p>
                    <p className="mt-0.5 font-semibold">
                      <PriceDisplay amountRial={offer.purchasePriceRial} />
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)]">قیمت نهایی فروش</p>
                    <p className="mt-0.5 font-semibold text-[#2481cc]">
                      <PriceDisplay amountRial={offer.sellingPriceRial} />
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)]">سود ناخالص تخمینی</p>
                    <p className="mt-0.5 font-semibold text-emerald-700">
                      <PriceDisplay amountRial={offer.estimatedProfitRial} />
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)]">پرداخت و انقضا</p>
                    <p className="mt-0.5 font-medium">
                      {OFFER_PAYMENT_MODE_LABELS[offer.paymentMode]} •{" "}
                      <JalaliDate value={offer.expiresAt} />
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>

        {/* Internal Notes & Timeline */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <h3 className="text-xs font-bold">یادداشت‌های داخلی</h3>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.internalNotes.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  یادداشتی ثبت نشده است.
                </p>
              ) : (
                detail.internalNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-slate-50 p-3 text-xs"
                  >
                    <p className="whitespace-pre-line">{note.content}</p>
                    <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                      {note.author.fullName ?? note.author.phone} •{" "}
                      <JalaliDate value={note.createdAt} withTime />
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h3 className="text-xs font-bold">تاریخچه وضعیت</h3>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.statusHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-2 border-r-2 border-[#2481cc]/40 pr-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold">
                      {REQUEST_STATUS_META[h.toStatus].label}
                    </span>
                    {h.reason && (
                      <p className="mt-0.5 text-[var(--text-muted)]">
                        {h.reason}
                      </p>
                    )}
                  </div>
                  <JalaliDate
                    value={h.createdAt}
                    withTime
                    className="shrink-0 text-[11px] text-[var(--text-muted)]"
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}
