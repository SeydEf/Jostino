import { notFound } from "next/navigation";
import { AttributeFieldType } from "@prisma/client";
import { AlertTriangle, FileText } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { isDeadlineApproaching } from "@/lib/date";
import { toPersianDigits } from "@/lib/utils/digits";
import {
  DEADLINE_TYPE_LABELS,
  DELIVERY_METHOD_LABELS,
  PURCHASE_PRIORITY_META,
  REQUEST_STATUS_META,
} from "@/modules/requests/labels";
import { getAuthorizedRequestDetail } from "@/server/services/request.service";
import { getCustomerOffersForRequest } from "@/server/services/offer.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { JalaliDate } from "@/components/shared/jalali-date";
import { PriceDisplay } from "@/components/shared/price-display";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { RequestCustomerActions } from "@/components/requests/request-customer-actions";
import { OfferComparison } from "@/components/offers/offer-comparison";

function formatDynamicValue(
  fieldType: AttributeFieldType,
  valueJson: unknown,
  options: Array<{ value: string; label: string }>,
): React.ReactNode {
  const optMap = new Map(options.map((o) => [o.value, o.label]));

  if (fieldType === AttributeFieldType.BOOLEAN) {
    return valueJson === true ? "بله" : "خیر";
  }
  if (
    fieldType === AttributeFieldType.SELECT ||
    fieldType === AttributeFieldType.RADIO
  ) {
    const str = String(valueJson);
    return optMap.get(str) ?? str;
  }
  if (
    fieldType === AttributeFieldType.MULTI_SELECT ||
    (fieldType === AttributeFieldType.CHECKBOX && Array.isArray(valueJson))
  ) {
    return (valueJson as string[])
      .map((v) => optMap.get(v) ?? v)
      .join("، ");
  }
  if (fieldType === AttributeFieldType.CHECKBOX) {
    return valueJson ? "تأیید شده" : "خیر";
  }
  if (fieldType === AttributeFieldType.COLOR && typeof valueJson === "string") {
    return (
      <span className="inline-flex items-center gap-2">
        <span
          className="inline-block h-4 w-4 rounded-full border border-slate-300"
          style={{ backgroundColor: valueJson }}
        />
        <span dir="ltr" className="font-mono text-xs">
          {valueJson}
        </span>
      </span>
    );
  }
  if (
    fieldType === AttributeFieldType.FILE_UPLOAD &&
    Array.isArray(valueJson)
  ) {
    return (
      <div className="flex flex-wrap gap-2">
        {(valueJson as string[]).map((fileId, idx) => (
          <a
            key={fileId}
            href={`/api/files/${fileId}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-[#2481cc] hover:underline"
          >
            فایل ضمیمه {toPersianDigits(idx + 1)}
          </a>
        ))}
      </div>
    );
  }
  if (fieldType === AttributeFieldType.DATE && typeof valueJson === "string") {
    return <JalaliDate value={valueJson} />;
  }
  if (typeof valueJson === "number") {
    return toPersianDigits(valueJson);
  }
  return String(valueJson);
}

export default async function CustomerRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuthContext();
  const { id } = await params;

  let detail;
  let offers = [] as Awaited<ReturnType<typeof getCustomerOffersForRequest>>;
  try {
    detail = await getAuthorizedRequestDetail(auth, id);
    offers = await getCustomerOffersForRequest(auth, id);
  } catch {
    notFound();
  }

  const statusMeta = REQUEST_STATUS_META[detail.status];
  const priorityMeta = PURCHASE_PRIORITY_META[detail.priority];
  const approaching =
    detail.deadlineAt !== null && isDeadlineApproaching(detail.deadlineAt);

  return (
    <>
      <TopAppBar
        title={detail.title}
        subtitle={`کد پیگیری: ${detail.requestCode}`}
        backHref="/requests"
      />

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {approaching && detail.deadlineAt && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              مهلت این درخواست تا{" "}
              <JalaliDate value={detail.deadlineAt} withTime /> به پایان می‌رسد.
              در صورت نیاز می‌توانید مهلت را تمدید کنید.
            </span>
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              <span className="text-xs text-[var(--text-muted)]">
                {detail.category.name}
                {detail.subcategory ? ` / ${detail.subcategory.name}` : ""}
              </span>
            </div>
            <JalaliDate
              value={detail.createdAt}
              withTime
              className="text-xs text-[var(--text-muted)]"
            />
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[var(--text-muted)]">تعداد</p>
                <p className="mt-0.5 font-semibold">
                  {toPersianDigits(detail.quantity)} عدد
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">اولویت خرید</p>
                <p className="mt-0.5 font-semibold">{priorityMeta.label}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">تحویل ترجیحی</p>
                <p className="mt-0.5 font-semibold">
                  {DELIVERY_METHOD_LABELS[detail.preferredDelivery]}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">بازه بودجه</p>
                <p className="mt-0.5 font-semibold">
                  {detail.budgetMinRial !== null || detail.budgetMaxRial !== null ? (
                    <>
                      {detail.budgetMinRial !== null ? (
                        <PriceDisplay amountRial={detail.budgetMinRial} />
                      ) : (
                        "—"
                      )}
                      {" تا "}
                      {detail.budgetMaxRial !== null ? (
                        <PriceDisplay amountRial={detail.budgetMaxRial} />
                      ) : (
                        "—"
                      )}
                    </>
                  ) : (
                    "نامشخص"
                  )}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-2">
                <p className="text-[var(--text-muted)]">مهلت</p>
                <p className="mt-0.5 font-semibold">
                  {detail.deadlineAt ? (
                    <JalaliDate value={detail.deadlineAt} withTime />
                  ) : (
                    DEADLINE_TYPE_LABELS[detail.deadlineType]
                  )}
                </p>
              </div>
            </div>

            {detail.description && (
              <div className="border-t border-[var(--border-hairline)] pt-3">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  توضیحات
                </p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--text-primary)]">
                  {detail.description}
                </p>
              </div>
            )}

            <div className="border-t border-[var(--border-hairline)] pt-3">
              <RequestCustomerActions
                requestId={detail.id}
                status={detail.status}
              />
            </div>
          </CardContent>
        </Card>

        <OfferComparison offers={offers} />

        {/* Dynamic Specifications */}
        {detail.attributeValues.length > 0 && (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">مشخصات فنی و اختصاصی کالا</h2>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-hairline)] p-0">
              {detail.attributeValues.map((av) => (
                <div
                  key={av.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
                >
                  <span className="text-[var(--text-muted)]">
                    {av.attribute.title}
                  </span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {formatDynamicValue(
                      av.attribute.fieldType,
                      av.valueJson,
                      av.attribute.options,
                    )}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Attachments */}
        {detail.attachments.length > 0 && (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">تصاویر و فایل‌های مرجع</h2>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {detail.attachments.map((att) => {
                const isImage = att.file.mimeType.startsWith("image/");
                const href = `/api/files/${att.file.id}`;
                return (
                  <a
                    key={att.id}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] p-2 hover:bg-slate-50"
                  >
                    {isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={href}
                        alt={att.file.originalName}
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                    ) : (
                      <FileText className="h-6 w-6 text-[#2481cc]" />
                    )}
                    <span className="max-w-36 truncate text-xs">
                      {att.file.originalName}
                    </span>
                  </a>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Status Timeline */}
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">تاریخچه تغییرات وضعیت</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {detail.statusHistory.map((item) => {
              const meta = REQUEST_STATUS_META[item.toStatus];
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-r-2 border-[#2481cc]/40 pr-3"
                >
                  <div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    {item.reason && (
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {item.reason}
                      </p>
                    )}
                  </div>
                  <JalaliDate
                    value={item.createdAt}
                    withTime
                    className="shrink-0 text-[11px] text-[var(--text-muted)]"
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
