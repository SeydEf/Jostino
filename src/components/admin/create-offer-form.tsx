"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DeliveryMethod,
  OfferCondition,
  OfferPaymentMode,
} from "@prisma/client";
import { PlusCircle } from "lucide-react";
import { formatToman, tomanToRial } from "@/lib/money";
import { OFFER_CONDITION_LABELS } from "@/modules/offers/labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  FileUploadField,
  type UploadedFileItem,
} from "@/components/forms/file-upload-field";

interface RequestAttributeItem {
  key: string;
  title: string;
  importanceWeight: number;
}

export function CreateOfferForm({
  requestId,
  requestAttributes,
}: {
  requestId: string;
  requestAttributes: RequestAttributeItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [brand, setBrand] = React.useState("");
  const [model, setModel] = React.useState("");
  const [condition, setCondition] = React.useState<OfferCondition>(
    OfferCondition.NEW_ORIGINAL,
  );
  const [authenticityNote, setAuthenticityNote] = React.useState("");
  const [differenceNote, setDifferenceNote] = React.useState("");
  const [warrantyInfo, setWarrantyInfo] = React.useState("");

  const [purchasePriceToman, setPurchasePriceToman] = React.useState("");
  const [ancillaryCostsToman, setAncillaryCostsToman] = React.useState("0");
  const [sellingPriceToman, setSellingPriceToman] = React.useState("");
  const [deliveryFeeToman, setDeliveryFeeToman] = React.useState("0");
  const [leadTimeDays, setLeadTimeDays] = React.useState("3");
  const [expiresAtDate, setExpiresAtDate] = React.useState("");

  const [paymentMode, setPaymentMode] = React.useState<OfferPaymentMode>(
    OfferPaymentMode.FULL_ONLY,
  );
  const [depositPercent, setDepositPercent] = React.useState("30");
  const [balanceDueDays, setBalanceDueDays] = React.useState("7");
  const [requireFullBeforeShip, setRequireFullBeforeShip] = React.useState(true);
  const [allowShipping, setAllowShipping] = React.useState(true);
  const [allowPickup, setAllowPickup] = React.useState(true);

  const [files, setFiles] = React.useState<UploadedFileItem[]>([]);
  const [attributeMatches, setAttributeMatches] = React.useState<
    Record<string, "EXACT" | "PARTIAL" | "MISMATCH">
  >(() => {
    const initial: Record<string, "EXACT" | "PARTIAL" | "MISMATCH"> = {};
    for (const a of requestAttributes) initial[a.key] = "EXACT";
    return initial;
  });
  const [overrideScore, setOverrideScore] = React.useState("");
  const [matchScoreNote, setMatchScoreNote] = React.useState("");

  const profitPreviewRial = React.useMemo(() => {
    try {
      if (!sellingPriceToman || !purchasePriceToman) return null;
      const sell = tomanToRial(sellingPriceToman);
      const buy = tomanToRial(purchasePriceToman);
      const anc = tomanToRial(ancillaryCostsToman || "0");
      return sell - buy - anc;
    } catch {
      return null;
    }
  }, [sellingPriceToman, purchasePriceToman, ancillaryCostsToman]);

  async function handleSubmit(publishImmediately: boolean) {
    setError(null);
    const allowedDeliveryMethods: DeliveryMethod[] = [];
    if (allowShipping) allowedDeliveryMethods.push(DeliveryMethod.SHIPPING);
    if (allowPickup) allowedDeliveryMethods.push(DeliveryMethod.PICKUP);

    if (allowedDeliveryMethods.length === 0) {
      setError("حداقل یک روش تحویل باید مجاز باشد.");
      return;
    }
    if (!expiresAtDate) {
      setError("تاریخ انقضای پیشنهاد را انتخاب کنید.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/admin/requests/${requestId}/offers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          brand: brand || null,
          model: model || null,
          condition,
          authenticityNote: authenticityNote || null,
          differenceNote: differenceNote || null,
          warrantyInfo: warrantyInfo || null,
          purchasePriceToman,
          ancillaryCostsToman: ancillaryCostsToman || "0",
          sellingPriceToman,
          deliveryFeeToman: deliveryFeeToman || "0",
          leadTimeDays: Number(leadTimeDays),
          expiresAt: new Date(`${expiresAtDate}T23:59:59+03:30`).toISOString(),
          paymentMode,
          depositPercent:
            paymentMode === OfferPaymentMode.DEPOSIT_ALLOWED
              ? Number(depositPercent)
              : null,
          balanceDueDays:
            paymentMode === OfferPaymentMode.DEPOSIT_ALLOWED
              ? Number(balanceDueDays)
              : null,
          requireFullBeforeShip,
          allowedDeliveryMethods,
          attachmentFileIds: files.map((f) => f.id),
          attributeMatches,
          overrideMatchScore: overrideScore ? Number(overrideScore) : null,
          matchScoreNote: matchScoreNote || null,
          publishImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ثبت پیشنهاد.");
        return;
      }

      setOpen(false);
      setTitle("");
      setBrand("");
      setModel("");
      setSellingPriceToman("");
      setPurchasePriceToman("");
      setFiles([]);
      router.refresh();
    } catch {
      setError("خطا در ارتباط با سرور.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button size="md" onClick={() => setOpen(true)}>
        <PlusCircle className="h-4 w-4" />
        ثبت پیشنهاد جدید برای این درخواست
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-bold">ثبت پیشنهاد تأمین جدید</h3>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          بستن فرم
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="نام محصول پیشنهادی *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              نوع و اصالت کالا *
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as OfferCondition)}
              className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-sm"
            >
              {(Object.keys(OFFER_CONDITION_LABELS) as OfferCondition[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {OFFER_CONDITION_LABELS[key]}
                  </option>
                ),
              )}
            </select>
          </div>
          <Input
            label="برند"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
          <Input
            label="مدل"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="شرایط گارانتی"
            value={warrantyInfo}
            onChange={(e) => setWarrantyInfo(e.target.value)}
          />
          <Input
            label="توضیح اصالت / سلامت"
            value={authenticityNote}
            onChange={(e) => setAuthenticityNote(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            توضیح تفاوت‌ها با درخواست اصلی مشتری
          </label>
          <textarea
            rows={2}
            value={differenceNote}
            onChange={(e) => setDifferenceNote(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] p-3 text-sm"
          />
        </div>

        {/* Private Admin Financial Section */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
          <p className="text-xs font-semibold text-amber-900">
            اطلاعات مالی (قیمت خرید و سود هرگز به مشتری نمایش داده نمی‌شود)
          </p>
          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              label="قیمت خرید داخلی (تومان) *"
              dir="ltr"
              inputMode="numeric"
              value={purchasePriceToman}
              onChange={(e) => setPurchasePriceToman(e.target.value)}
            />
            <Input
              label="هزینه‌های جانبی (تومان)"
              dir="ltr"
              inputMode="numeric"
              value={ancillaryCostsToman}
              onChange={(e) => setAncillaryCostsToman(e.target.value)}
            />
            <Input
              label="قیمت نهایی فروش (تومان) *"
              dir="ltr"
              inputMode="numeric"
              value={sellingPriceToman}
              onChange={(e) => setSellingPriceToman(e.target.value)}
            />
            <Input
              label="هزینه ارسال (تومان)"
              dir="ltr"
              inputMode="numeric"
              value={deliveryFeeToman}
              onChange={(e) => setDeliveryFeeToman(e.target.value)}
            />
          </div>
          {profitPreviewRial !== null && (
            <p className="text-xs font-semibold text-emerald-800">
              سود ناخالص تخمینی: {formatToman(profitPreviewRial)}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="زمان تأمین (روز) *"
            type="number"
            min={0}
            dir="ltr"
            value={leadTimeDays}
            onChange={(e) => setLeadTimeDays(e.target.value)}
          />
          <Input
            label="تاریخ انقضای پیشنهاد *"
            type="date"
            dir="ltr"
            value={expiresAtDate}
            onChange={(e) => setExpiresAtDate(e.target.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              شرایط پرداخت
            </label>
            <select
              value={paymentMode}
              onChange={(e) =>
                setPaymentMode(e.target.value as OfferPaymentMode)
              }
              className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-sm"
            >
              <option value={OfferPaymentMode.FULL_ONLY}>
                پرداخت کامل الزامی
              </option>
              <option value={OfferPaymentMode.DEPOSIT_ALLOWED}>
                امکان پرداخت بیعانه
              </option>
            </select>
          </div>
        </div>

        {paymentMode === OfferPaymentMode.DEPOSIT_ALLOWED && (
          <div className="grid gap-3 rounded-xl border border-[var(--border-hairline)] bg-slate-50 p-3 sm:grid-cols-3">
            <Input
              label="درصد بیعانه (۱ تا ۹۹)"
              type="number"
              dir="ltr"
              value={depositPercent}
              onChange={(e) => setDepositPercent(e.target.value)}
            />
            <Input
              label="مهلت تسویه مانده (روز)"
              type="number"
              dir="ltr"
              value={balanceDueDays}
              onChange={(e) => setBalanceDueDays(e.target.value)}
            />
            <label className="flex items-center gap-2 pt-5 text-xs font-medium">
              <input
                type="checkbox"
                checked={requireFullBeforeShip}
                onChange={(e) => setRequireFullBeforeShip(e.target.checked)}
              />
              <span>تسویه کامل قبل از ارسال الزامی است</span>
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-4 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={allowShipping}
              onChange={(e) => setAllowShipping(e.target.checked)}
            />
            <span>ارسال پستی/پیک مجاز است</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={allowPickup}
              onChange={(e) => setAllowPickup(e.target.checked)}
            />
            <span>تحویل حضوری مجاز است</span>
          </label>
        </div>

        {/* Attribute Match Evaluation */}
        {requestAttributes.length > 0 && (
          <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3">
            <p className="text-xs font-semibold">
              ارزیابی تطابق ویژگی‌های درخواست (جهت محاسبه امتیاز واقعی)
            </p>
            <div className="space-y-2">
              {requestAttributes.map((attr) => (
                <div
                  key={attr.key}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span>{attr.title}</span>
                  <select
                    value={attributeMatches[attr.key] ?? "EXACT"}
                    onChange={(e) =>
                      setAttributeMatches((prev) => ({
                        ...prev,
                        [attr.key]: e.target.value as
                          | "EXACT"
                          | "PARTIAL"
                          | "MISMATCH",
                      }))
                    }
                    className="rounded-lg border border-[var(--border-hairline)] bg-white px-2 py-1"
                  >
                    <option value="EXACT">تطابق کامل</option>
                    <option value="PARTIAL">تطابق نسبی</option>
                    <option value="MISMATCH">عدم تطابق</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="بازبینی دستی امتیاز تطابق (اختیاری، ۰ تا ۱۰۰)"
            type="number"
            min={0}
            max={100}
            dir="ltr"
            value={overrideScore}
            onChange={(e) => setOverrideScore(e.target.value)}
          />
          <Input
            label="توضیح بازبینی امتیاز"
            value={matchScoreNote}
            onChange={(e) => setMatchScoreNote(e.target.value)}
          />
        </div>

        <FileUploadField
          label="تصویر یا مشخصات محصول پیشنهادی"
          value={files}
          onChange={setFiles}
        />

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            variant="secondary"
            loading={busy}
            onClick={() => handleSubmit(false)}
          >
            ذخیره پیش‌نویس پیشنهاد
          </Button>
          <Button loading={busy} onClick={() => handleSubmit(true)}>
            ثبت و ارسال به مشتری
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
