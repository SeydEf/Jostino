"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function ProfileForm({
  initialFullName,
  initialEmail,
  initialNationalCode,
}: {
  initialFullName: string | null;
  initialEmail: string | null;
  initialNationalCode: string | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialFullName ?? "");
  const [email, setEmail] = React.useState(initialEmail ?? "");
  const [nationalCode, setNationalCode] = React.useState(
    initialNationalCode ?? "",
  );
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName || null,
          email: email || null,
          nationalCode: nationalCode || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ذخیره اطلاعات.");
        return;
      }
      setMessage("اطلاعات پروفایل با موفقیت ذخیره شد.");
      router.refresh();
    } catch {
      setError("خطا در ارتباط با سرور.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-sm font-semibold">مشخصات هویتی و تماس</h2>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="نام و نام خانوادگی"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: علی محمدی"
          />
          <Input
            label="ایمیل (اختیاری)"
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
          <Input
            label="کد ملی (اختیاری - جهت تحویل حضوری یا فاکتور)"
            dir="ltr"
            maxLength={10}
            value={nationalCode}
            onChange={(e) => setNationalCode(e.target.value)}
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {message && <p className="text-xs text-emerald-700">{message}</p>}
          <Button type="submit" size="md" loading={saving}>
            <Save className="h-4 w-4" />
            ذخیره تغییرات
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
