"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProductRequestStatus } from "@prisma/client";
import { ALLOWED_REQUEST_TRANSITIONS } from "@/modules/requests/state-machine";
import { REQUEST_STATUS_META } from "@/modules/requests/labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function RequestManagementPanel({
  requestId,
  currentStatus,
  currentSpecialistId,
  specialists,
}: {
  requestId: string;
  currentStatus: ProductRequestStatus;
  currentSpecialistId: string | null;
  specialists: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [specialistId, setSpecialistId] = React.useState(
    currentSpecialistId ?? "",
  );
  const [nextStatus, setNextStatus] = React.useState<string>("");
  const [statusReason, setStatusReason] = React.useState("");
  const [noteContent, setNoteContent] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const validTransitions = ALLOWED_REQUEST_TRANSITIONS[currentStatus] ?? [];

  async function postJson(url: string, body: unknown) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در انجام عملیات.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("خطا در ارتباط با سرور.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {error && (
        <div className="lg:col-span-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Specialist Assignment */}
      <Card>
        <CardHeader>
          <h3 className="text-xs font-bold">تخصیص به کارشناس</h3>
        </CardHeader>
        <CardContent className="space-y-3">
          <select
            value={specialistId}
            onChange={(e) => setSpecialistId(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-xs"
          >
            <option value="">انتخاب کارشناس...</option>
            {specialists.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.label}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            className="w-full"
            loading={busy}
            disabled={!specialistId}
            onClick={() =>
              postJson(`/api/admin/requests/${requestId}/assign`, {
                specialistId,
              })
            }
          >
            ثبت تخصیص
          </Button>
        </CardContent>
      </Card>

      {/* Status Transition */}
      <Card>
        <CardHeader>
          <h3 className="text-xs font-bold">تغییر وضعیت درخواست</h3>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-xs"
          >
            <option value="">انتخاب وضعیت بعدی...</option>
            {validTransitions.map((st) => (
              <option key={st} value={st}>
                {REQUEST_STATUS_META[st].label}
              </option>
            ))}
          </select>
          <input
            placeholder="توضیح / پیام برای مشتری (برای درخواست اطلاعات الزامی)"
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] px-3 text-xs"
          />
          <Button
            size="sm"
            className="w-full"
            loading={busy}
            disabled={!nextStatus}
            onClick={async () => {
              const ok = await postJson(
                `/api/admin/requests/${requestId}/status`,
                {
                  toStatus: nextStatus,
                  reason: statusReason || undefined,
                },
              );
              if (ok) {
                setNextStatus("");
                setStatusReason("");
              }
            }}
          >
            اعمال وضعیت
          </Button>
        </CardContent>
      </Card>

      {/* Internal Note */}
      <Card>
        <CardHeader>
          <h3 className="text-xs font-bold">یادداشت داخلی (محرمانه تیم)</h3>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <textarea
            rows={2}
            placeholder="یادداشت داخلی جهت همکاران تأمین..."
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] p-2.5 text-xs"
          />
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            loading={busy}
            disabled={noteContent.trim().length < 2}
            onClick={async () => {
              const ok = await postJson(
                `/api/admin/requests/${requestId}/notes`,
                { content: noteContent },
              );
              if (ok) setNoteContent("");
            }}
          >
            ثبت یادداشت داخلی
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
