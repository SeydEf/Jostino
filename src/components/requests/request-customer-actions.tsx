"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProductRequestStatus } from "@prisma/client";
import { CalendarPlus, MessageSquarePlus, Send, XCircle } from "lucide-react";
import { CUSTOMER_CANCELLABLE_STATUSES } from "@/modules/requests/state-machine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  FileUploadField,
  type UploadedFileItem,
} from "@/components/forms/file-upload-field";

export function RequestCustomerActions({
  requestId,
  status,
}: {
  requestId: string;
  status: ProductRequestStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [extendOpen, setExtendOpen] = React.useState(false);
  const [newDeadline, setNewDeadline] = React.useState("");

  const [replyOpen, setReplyOpen] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [replyFiles, setReplyFiles] = React.useState<UploadedFileItem[]>([]);

  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");

  const canCancel = CUSTOMER_CANCELLABLE_STATUSES.includes(status);
  const canExtend =
    status !== ProductRequestStatus.CANCELLED &&
    status !== ProductRequestStatus.CLOSED &&
    status !== ProductRequestStatus.CONVERTED_TO_ORDER &&
    status !== ProductRequestStatus.UNSUCCESSFUL;

  async function callAction(url: string, body?: unknown) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "عملیات با خطا مواجه شد.");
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
    <div className="space-y-2">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {status === ProductRequestStatus.DRAFT && (
          <Button
            size="sm"
            loading={busy}
            onClick={() => callAction(`/api/requests/${requestId}/submit`)}
          >
            <Send className="h-4 w-4" />
            ارسال نهایی درخواست
          </Button>
        )}

        {status === ProductRequestStatus.NEEDS_INFORMATION && (
          <Button size="sm" onClick={() => setReplyOpen(true)}>
            <MessageSquarePlus className="h-4 w-4" />
            ارسال اطلاعات تکمیلی
          </Button>
        )}

        {canExtend && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExtendOpen(true)}
          >
            <CalendarPlus className="h-4 w-4" />
            تمدید / تنظیم مهلت
          </Button>
        )}

        {canCancel && (
          <Button
            variant="ghost"
            size="sm"
            className="text-rose-600 hover:bg-rose-50"
            onClick={() => setCancelOpen(true)}
          >
            <XCircle className="h-4 w-4" />
            لغو درخواست
          </Button>
        )}
      </div>

      {/* Extend Deadline BottomSheet */}
      <BottomSheet
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title="تمدید مهلت درخواست"
      >
        <div className="space-y-4">
          <Input
            label="تاریخ جدید پایان مهلت"
            type="date"
            dir="ltr"
            value={newDeadline}
            onChange={(e) => setNewDeadline(e.target.value)}
          />
          <Button
            className="w-full"
            loading={busy}
            disabled={!newDeadline}
            onClick={async () => {
              const ok = await callAction(
                `/api/requests/${requestId}/extend-deadline`,
                {
                  deadlineAt: new Date(
                    `${newDeadline}T23:59:59+03:30`,
                  ).toISOString(),
                },
              );
              if (ok) setExtendOpen(false);
            }}
          >
            ثبت مهلت جدید
          </Button>
        </div>
      </BottomSheet>

      {/* Reply to NEEDS_INFORMATION BottomSheet */}
      <BottomSheet
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        title="ارسال اطلاعات تکمیلی برای کارشناس"
      >
        <div className="space-y-4">
          <textarea
            rows={4}
            placeholder="توضیحات یا مشخصات درخواستی را بنویسید..."
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] p-3 text-sm focus:border-[#2481cc] focus:outline-none"
          />
          <FileUploadField
            label="تصویر یا فایل ضمیمه (اختیاری)"
            value={replyFiles}
            onChange={setReplyFiles}
          />
          <Button
            className="w-full"
            loading={busy}
            onClick={async () => {
              const ok = await callAction(
                `/api/requests/${requestId}/reply-info`,
                {
                  message: replyText,
                  attachmentFileIds: replyFiles.map((f) => f.id),
                },
              );
              if (ok) {
                setReplyOpen(false);
                setReplyText("");
                setReplyFiles([]);
              }
            }}
          >
            ارسال پاسخ
          </Button>
        </div>
      </BottomSheet>

      {/* Cancel Confirmation BottomSheet */}
      <BottomSheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="لغو درخواست"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            آیا از لغو این درخواست اطمینان دارید؟
          </p>
          <Input
            label="دلیل لغو (اختیاری)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setCancelOpen(false)}
            >
              انصراف
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={busy}
              onClick={async () => {
                const ok = await callAction(
                  `/api/requests/${requestId}/cancel`,
                  { reason: cancelReason },
                );
                if (ok) setCancelOpen(false);
              }}
            >
              تأیید لغو
            </Button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
