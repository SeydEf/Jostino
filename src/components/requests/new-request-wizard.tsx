"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Layers,
  MapPin,
  Package,
  Truck,
} from "lucide-react";
import {
  DeadlineType,
  DeliveryMethod,
  PurchasePriority,
} from "@prisma/client";
import { cn } from "@/lib/utils/cn";
import { toPersianDigits } from "@/lib/utils/digits";
import { formatJalaliDate } from "@/lib/date";
import type {
  CategoryTreeDTO,
  DynamicAttributeDTO,
} from "@/modules/catalog/types";
import { PURCHASE_PRIORITY_META } from "@/modules/requests/labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicFieldRenderer } from "@/components/forms/dynamic-field-renderer";
import {
  FileUploadField,
  type UploadedFileItem,
} from "@/components/forms/file-upload-field";

export function NewRequestWizard({
  categories,
}: {
  categories: CategoryTreeDTO[];
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(1);

  // Step 1
  const [categoryId, setCategoryId] = React.useState("");
  const [subcategoryId, setSubcategoryId] = React.useState("");

  // Dynamic Schema
  const [attributes, setAttributes] = React.useState<DynamicAttributeDTO[]>([]);
  const [loadingSchema, setLoadingSchema] = React.useState(false);
  const [dynamicValues, setDynamicValues] = React.useState<
    Record<string, unknown>
  >({});
  const [uploadedFilesMap, setUploadedFilesMap] = React.useState<
    Record<string, UploadedFileItem>
  >({});

  // Step 2
  const [title, setTitle] = React.useState("");
  const [quantity, setQuantity] = React.useState("1");

  // Step 3
  const [description, setDescription] = React.useState("");
  const [referenceFiles, setReferenceFiles] = React.useState<UploadedFileItem[]>(
    [],
  );
  const [priority, setPriority] = React.useState<PurchasePriority>(
    PurchasePriority.BALANCED,
  );
  const [budgetMinToman, setBudgetMinToman] = React.useState("");
  const [budgetMaxToman, setBudgetMaxToman] = React.useState("");

  // Step 4
  const [deadlineType, setDeadlineType] = React.useState<DeadlineType>(
    DeadlineType.OPEN_ENDED,
  );
  const [deadlineDateInput, setDeadlineDateInput] = React.useState("");
  const [preferredDelivery, setPreferredDelivery] =
    React.useState<DeliveryMethod>(DeliveryMethod.SHIPPING);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  React.useEffect(() => {
    if (!categoryId) {
      setAttributes([]);
      return;
    }

    let cancelled = false;
    setLoadingSchema(true);
    const params = new URLSearchParams({ categoryId });
    if (subcategoryId) params.set("subcategoryId", subcategoryId);

    fetch(`/api/catalog/form-schema?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const attrs: DynamicAttributeDTO[] = data.attributes ?? [];
        setAttributes(attrs);
        setDynamicValues((prev) => {
          const next = { ...prev };
          for (const attr of attrs) {
            if (next[attr.key] === undefined && attr.defaultValue !== null) {
              next[attr.key] = attr.defaultValue;
            }
          }
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) setError("خطا در بارگذاری فیلدهای دسته‌بندی.");
      })
      .finally(() => {
        if (!cancelled) setLoadingSchema(false);
      });

    return () => {
      cancelled = true;
    };
  }, [categoryId, subcategoryId]);

  function handleNextFromStep1() {
    setError(null);
    if (!categoryId) {
      setError("لطفاً یک دسته‌بندی انتخاب کنید.");
      return;
    }
    setStep(2);
  }

  function handleNextFromStep2() {
    setError(null);
    if (title.trim().length < 3) {
      setError("عنوان کالا باید حداقل ۳ کاراکتر باشد.");
      return;
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      setError("تعداد باید حداقل ۱ باشد.");
      return;
    }
    for (const attr of attributes) {
      const val = dynamicValues[attr.key];
      const empty =
        val === undefined ||
        val === null ||
        val === "" ||
        (Array.isArray(val) && val.length === 0);
      if (attr.isRequired && empty) {
        setError(`لطفاً فیلد الزامی «${attr.title}» را تکمیل کنید.`);
        return;
      }
    }
    setStep(3);
  }

  async function submitRequest(submitImmediately: boolean) {
    setError(null);
    setSubmitting(true);

    try {
      const deadlineAtIso =
        deadlineType === DeadlineType.FIXED_DATE && deadlineDateInput
          ? new Date(`${deadlineDateInput}T23:59:59+03:30`).toISOString()
          : null;

      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          categoryId,
          subcategoryId: subcategoryId || null,
          description: description || null,
          quantity: Number(quantity),
          budgetMinToman: budgetMinToman || null,
          budgetMaxToman: budgetMaxToman || null,
          priority,
          deadlineType,
          deadlineAt: deadlineAtIso,
          preferredDelivery,
          attributes: dynamicValues,
          attachmentFileIds: referenceFiles.map((f) => f.id),
          submitImmediately,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ثبت درخواست.");
        return;
      }

      router.push(`/requests/${data.request.id}`);
      router.refresh();
    } catch {
      setError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Progress Steps */}
      <div className="grid grid-cols-4 gap-1.5">
        {[
          { num: 1, label: "دسته‌بندی" },
          { num: 2, label: "مشخصات کالا" },
          { num: 3, label: "اولویت و بودجه" },
          { num: 4, label: "مهلت و تحویل" },
        ].map((item) => (
          <div key={item.num} className="space-y-1.5">
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors",
                step >= item.num ? "bg-[#2481cc]" : "bg-slate-200",
              )}
            />
            <p
              className={cn(
                "text-center text-[11px] font-medium",
                step === item.num
                  ? "text-[#2481cc]"
                  : "text-[var(--text-muted)]",
              )}
            >
              {toPersianDigits(item.num)}. {item.label}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* STEP 1: Category & Subcategory */}
      {step === 1 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#2481cc]" />
              <h2 className="text-sm font-bold">انتخاب دسته‌بندی کالا</h2>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {categories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      setSubcategoryId("");
                      setDynamicValues({});
                    }}
                    className={cn(
                      "rounded-2xl border p-3.5 text-right transition-colors",
                      selected
                        ? "border-[#2481cc] bg-[#eaf4fc]"
                        : "border-[var(--border-hairline)] bg-white hover:bg-slate-50",
                    )}
                  >
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {cat.name}
                    </p>
                    {cat.description && (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {cat.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedCategory && selectedCategory.children.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  زیردسته (اختیاری)
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedCategory.children.map((sub) => {
                    const active = sub.id === subcategoryId;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          setSubcategoryId(active ? "" : sub.id)
                        }
                        className={cn(
                          "min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium",
                          active
                            ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                            : "border-[var(--border-hairline)] bg-white text-[var(--text-secondary)]",
                        )}
                      >
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <Button
              size="lg"
              className="w-full"
              onClick={handleNextFromStep1}
            >
              <span>ادامه به مشخصات کالا</span>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Title, Quantity & Dynamic Attributes */}
      {step === 2 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-[#2481cc]" />
              <h2 className="text-sm font-bold">مشخصات کالای موردنظر</h2>
            </div>

            <Input
              label="عنوان دقیق کالا *"
              placeholder="مثال: لپ‌تاپ ASUS ROG Strix G16 یا لنت ترمز جلو سرامیکی"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <Input
              label="تعداد موردنیاز *"
              type="number"
              min={1}
              dir="ltr"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />

            {loadingSchema ? (
              <div className="space-y-3 pt-2">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : attributes.length > 0 ? (
              <div className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  ویژگی‌های تخصصی دسته‌بندی
                </p>
                {attributes.map((attr) => (
                  <DynamicFieldRenderer
                    key={attr.id}
                    attribute={attr}
                    value={dynamicValues[attr.key]}
                    uploadedFilesMap={uploadedFilesMap}
                    onFilesUploaded={(files) =>
                      setUploadedFilesMap((prev) => {
                        const next = { ...prev };
                        for (const f of files) next[f.id] = f;
                        return next;
                      })
                    }
                    onChange={(val) =>
                      setDynamicValues((prev) => ({
                        ...prev,
                        [attr.key]: val,
                      }))
                    }
                  />
                ))}
              </div>
            ) : null}

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setStep(1)}
              >
                <ArrowRight className="h-4 w-4" />
                قبلی
              </Button>
              <Button
                size="lg"
                className="flex-1"
                onClick={handleNextFromStep2}
              >
                <span>ادامه</span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Description, Images, Priority & Budget */}
      {step === 3 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="text-sm font-bold">اولویت خرید، بودجه و تصاویر</h2>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                اولویت خرید شما چیست؟
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(PURCHASE_PRIORITY_META) as PurchasePriority[]).map(
                  (key) => {
                    const meta = PURCHASE_PRIORITY_META[key];
                    const active = priority === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPriority(key)}
                        className={cn(
                          "rounded-xl border p-3 text-right transition-colors",
                          active
                            ? "border-[#2481cc] bg-[#eaf4fc]"
                            : "border-[var(--border-hairline)] bg-white",
                        )}
                      >
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {meta.label}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {meta.description}
                        </p>
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="حداقل بودجه تقریبی (تومان)"
                inputMode="numeric"
                dir="ltr"
                placeholder="مثال: 5000000"
                value={budgetMinToman}
                onChange={(e) => setBudgetMinToman(e.target.value)}
              />
              <Input
                label="حداکثر بودجه تقریبی (تومان)"
                inputMode="numeric"
                dir="ltr"
                placeholder="مثال: 15000000"
                value={budgetMaxToman}
                onChange={(e) => setBudgetMaxToman(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                توضیحات تکمیلی (اختیاری)
              </label>
              <textarea
                rows={3}
                placeholder="هر نکته مهمی درباره کالا، جایگزین قابل قبول یا بسته‌بندی بنویسید..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-white px-3.5 py-2.5 text-sm focus:border-[#2481cc] focus:outline-none"
              />
            </div>

            <FileUploadField
              label="تصاویر مرجع یا کاتالوگ (اختیاری)"
              helperText="حداکثر ۵ تصویر یا فایل PDF تا ۵ مگابایت"
              value={referenceFiles}
              onChange={setReferenceFiles}
            />

            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="lg" onClick={() => setStep(2)}>
                <ArrowRight className="h-4 w-4" />
                قبلی
              </Button>
              <Button size="lg" className="flex-1" onClick={() => setStep(4)}>
                <span>مرحله نهایی</span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: Deadline & Delivery */}
      {step === 4 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-[#2481cc]" />
              <h2 className="text-sm font-bold">مهلت و نحوه تحویل</h2>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                مهلت دریافت پیشنهادها
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDeadlineType(DeadlineType.OPEN_ENDED)}
                  className={cn(
                    "rounded-xl border p-3 text-right",
                    deadlineType === DeadlineType.OPEN_ENDED
                      ? "border-[#2481cc] bg-[#eaf4fc]"
                      : "border-[var(--border-hairline)] bg-white",
                  )}
                >
                  <p className="text-sm font-semibold">باز تا تعیین تکلیف</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    درخواست تا زمان تأمین یا لغو فعال می‌ماند
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setDeadlineType(DeadlineType.FIXED_DATE)}
                  className={cn(
                    "rounded-xl border p-3 text-right",
                    deadlineType === DeadlineType.FIXED_DATE
                      ? "border-[#2481cc] bg-[#eaf4fc]"
                      : "border-[var(--border-hairline)] bg-white",
                  )}
                >
                  <p className="text-sm font-semibold">انتخاب تاریخ مشخص</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    تعیین آخرین فرصت برای دریافت پیشنهاد
                  </p>
                </button>
              </div>
            </div>

            {deadlineType === DeadlineType.FIXED_DATE && (
              <Input
                label="تاریخ پایان مهلت *"
                type="date"
                dir="ltr"
                value={deadlineDateInput}
                helperText={
                  deadlineDateInput
                    ? `معادل شمسی: ${formatJalaliDate(deadlineDateInput)}`
                    : "تاریخی در آینده انتخاب کنید"
                }
                onChange={(e) => setDeadlineDateInput(e.target.value)}
              />
            )}

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                روش تحویل ترجیحی
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreferredDelivery(DeliveryMethod.SHIPPING)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium",
                    preferredDelivery === DeliveryMethod.SHIPPING
                      ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                      : "border-[var(--border-hairline)] bg-white",
                  )}
                >
                  <Truck className="h-4 w-4" />
                  <span>ارسال به آدرس</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredDelivery(DeliveryMethod.PICKUP)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium",
                    preferredDelivery === DeliveryMethod.PICKUP
                      ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                      : "border-[var(--border-hairline)] bg-white",
                  )}
                >
                  <MapPin className="h-4 w-4" />
                  <span>تحویل حضوری</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button variant="outline" size="lg" onClick={() => setStep(3)}>
                <ArrowRight className="h-4 w-4" />
                قبلی
              </Button>
              <Button
                variant="secondary"
                size="lg"
                loading={submitting}
                onClick={() => submitRequest(false)}
              >
                ذخیره پیش‌نویس
              </Button>
              <Button
                size="lg"
                className="flex-1"
                loading={submitting}
                onClick={() => submitRequest(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>ثبت نهایی درخواست</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
