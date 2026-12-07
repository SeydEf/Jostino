"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AttributeFieldType } from "@prisma/client";
import { FolderPlus, Plus } from "lucide-react";
import { toPersianDigits } from "@/lib/utils/digits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AdminCategoryNode {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  displayOrder: number;
  attributes: Array<{
    id: string;
    key: string;
    title: string;
    fieldType: AttributeFieldType;
    isRequired: boolean;
    isActive: boolean;
    importanceWeight: number;
    displayOrder: number;
  }>;
  children: Array<{
    id: string;
    slug: string;
    name: string;
    isActive: boolean;
  }>;
}

const FIELD_TYPES = Object.values(AttributeFieldType);

export function CatalogManager({
  categories,
}: {
  categories: AdminCategoryNode[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // New category form
  const [catName, setCatName] = React.useState("");
  const [catSlug, setCatSlug] = React.useState("");
  const [catParentId, setCatParentId] = React.useState("");

  // New attribute form
  const [attrCatId, setAttrCatId] = React.useState(categories[0]?.id ?? "");
  const [attrKey, setAttrKey] = React.useState("");
  const [attrTitle, setAttrTitle] = React.useState("");
  const [attrType, setAttrType] = React.useState<AttributeFieldType>(
    AttributeFieldType.TEXT,
  );
  const [attrRequired, setAttrRequired] = React.useState(false);
  const [attrWeight, setAttrWeight] = React.useState("3");
  const [attrOptionsText, setAttrOptionsText] = React.useState("");

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/catalog/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName,
          slug: catSlug,
          parentId: catParentId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ایجاد دسته‌بندی.");
        return;
      }
      setCatName("");
      setCatSlug("");
      setCatParentId("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAttribute(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const options = attrOptionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const [val, lbl] = line.split(":");
          const cleanVal = (val ?? "").trim();
          const cleanLbl = (lbl ?? val ?? "").trim();
          return { value: cleanVal, label: cleanLbl, displayOrder: idx + 1 };
        });

      const res = await fetch("/api/admin/catalog/attributes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: attrCatId,
          key: attrKey,
          title: attrTitle,
          fieldType: attrType,
          isRequired: attrRequired,
          importanceWeight: Number(attrWeight),
          options,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ایجاد فیلد.");
        return;
      }
      setAttrKey("");
      setAttrTitle("");
      setAttrOptionsText("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleAttributeActive(attrId: string, currentActive: boolean) {
    await fetch(`/api/admin/catalog/attributes/${attrId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    router.refresh();
  }

  const allSelectableCategories = categories.flatMap((c) => [
    { id: c.id, label: c.name },
    ...c.children.map((ch) => ({ id: ch.id, label: `${c.name} / ${ch.name}` })),
  ]);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <FolderPlus className="h-4 w-4 text-[#2481cc]" />
              افزودن دسته‌بندی یا زیردسته
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <Input
                label="نام دسته‌بندی *"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
              <Input
                label="شناسه یکتا (Slug انگلیسی) *"
                dir="ltr"
                placeholder="industrial-tools"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                required
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  دسته‌بندی والد (اختیاری)
                </label>
                <select
                  value={catParentId}
                  onChange={(e) => setCatParentId(e.target.value)}
                  className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-sm"
                >
                  <option value="">دسته‌بندی اصلی</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" size="sm" loading={busy}>
                ثبت دسته‌بندی
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Plus className="h-4 w-4 text-[#2481cc]" />
              افزودن فیلد پویا (فرم‌ساز)
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateAttribute} className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  دسته‌بندی هدف *
                </label>
                <select
                  value={attrCatId}
                  onChange={(e) => setAttrCatId(e.target.value)}
                  className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-sm"
                >
                  {allSelectableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="عنوان فیلد *"
                  value={attrTitle}
                  onChange={(e) => setAttrTitle(e.target.value)}
                  required
                />
                <Input
                  label="شناسه فنی (key انگلیسی) *"
                  dir="ltr"
                  placeholder="ram_size"
                  value={attrKey}
                  onChange={(e) => setAttrKey(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    نوع فیلد
                  </label>
                  <select
                    value={attrType}
                    onChange={(e) =>
                      setAttrType(e.target.value as AttributeFieldType)
                    }
                    className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-sm"
                  >
                    {FIELD_TYPES.map((ft) => (
                      <option key={ft} value={ft}>
                        {ft}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  label="وزن اهمیت در امتیاز تطابق (۱ تا ۵)"
                  type="number"
                  min={1}
                  max={5}
                  dir="ltr"
                  value={attrWeight}
                  onChange={(e) => setAttrWeight(e.target.value)}
                />
              </div>
              {["SELECT", "MULTI_SELECT", "RADIO", "CHECKBOX"].includes(
                attrType,
              ) && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    گزینه‌ها (هر خط با فرمت value:عنوان)
                  </label>
                  <textarea
                    rows={3}
                    dir="ltr"
                    placeholder={"16gb:۱۶ گیگابایت\n32gb:۳۲ گیگابایت"}
                    value={attrOptionsText}
                    onChange={(e) => setAttrOptionsText(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] p-2.5 text-xs font-mono"
                  />
                </div>
              )}
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={attrRequired}
                  onChange={(e) => setAttrRequired(e.target.checked)}
                />
                <span>فیلد اجباری است</span>
              </label>
              <Button type="submit" size="sm" loading={busy}>
                افزودن فیلد
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Category & Attributes List */}
      <div className="space-y-3">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardHeader>
              <div>
                <h3 className="text-sm font-bold">{cat.name}</h3>
                <p dir="ltr" className="font-mono text-[11px] text-[var(--text-muted)]">
                  {cat.slug}
                </p>
              </div>
              <Badge tone={cat.isActive ? "success" : "neutral"}>
                {cat.isActive ? "فعال" : "غیرفعال"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {cat.children.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {cat.children.map((sub) => (
                    <Badge key={sub.id} tone="info">
                      زیردسته: {sub.name}
                    </Badge>
                  ))}
                </div>
              )}
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]">
                {cat.attributes.length === 0 ? (
                  <p className="p-3 text-xs text-[var(--text-muted)]">
                    فیلد اختصاصی تعریف نشده است.
                  </p>
                ) : (
                  cat.attributes.map((attr) => (
                    <div
                      key={attr.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold">{attr.title}</span>{" "}
                        <span dir="ltr" className="font-mono text-[11px] text-[var(--text-muted)]">
                          ({attr.key} • {attr.fieldType})
                        </span>
                        {attr.isRequired && (
                          <Badge tone="warning" className="mr-2">
                            اجباری
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          وزن: {toPersianDigits(attr.importanceWeight)}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            toggleAttributeActive(attr.id, attr.isActive)
                          }
                        >
                          {attr.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
