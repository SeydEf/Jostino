"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RoleCode } from "@prisma/client";
import { toPersianDigits } from "@/lib/utils/digits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface AdminUserItem {
  id: string;
  phone: string;
  fullName: string | null;
  isBanned: boolean;
  roles: Array<{ code: RoleCode; nameFa: string }>;
  requestsCount: number;
  ordersCount: number;
}

const ALL_ROLES: Array<{ code: RoleCode; label: string }> = [
  { code: RoleCode.CUSTOMER, label: "مشتری" },
  { code: RoleCode.OPERATOR, label: "کارشناس تأمین" },
  { code: RoleCode.SUPPORT, label: "پشتیبان" },
  { code: RoleCode.ADMIN, label: "مدیر" },
  { code: RoleCode.SUPER_ADMIN, label: "مدیر کل" },
];

export function UsersManager({
  users,
  canManageRoles,
}: {
  users: AdminUserItem[];
  canManageRoles: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function toggleBan(userId: string, nextBanned: boolean) {
    setError(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBanned: nextBanned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در تغییر وضعیت کاربر.");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function assignRole(userId: string, roleCode: RoleCode) {
    setError(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/roles`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleCodes: [roleCode] }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در تغییر نقش.");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {users.map((u) => (
        <Card key={u.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold">
                  {u.fullName ?? toPersianDigits(u.phone)}
                </p>
                {u.isBanned && <Badge tone="danger">مسدود</Badge>}
                {u.roles.map((r) => (
                  <Badge key={r.code} tone="info">
                    {r.nameFa}
                  </Badge>
                ))}
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                موبایل: {toPersianDigits(u.phone)} • درخواست‌ها:{" "}
                {toPersianDigits(u.requestsCount)} • سفارش‌ها:{" "}
                {toPersianDigits(u.ordersCount)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManageRoles && (
                <select
                  defaultValue={u.roles[0]?.code ?? RoleCode.CUSTOMER}
                  disabled={busyId === u.id}
                  onChange={(e) =>
                    assignRole(u.id, e.target.value as RoleCode)
                  }
                  className="min-h-9 rounded-xl border border-[var(--border-hairline)] bg-white px-2.5 text-xs"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}

              <Button
                variant={u.isBanned ? "secondary" : "outline"}
                size="sm"
                loading={busyId === u.id}
                onClick={() => toggleBan(u.id, !u.isBanned)}
              >
                {u.isBanned ? "رفع مسدودیت" : "مسدودسازی"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
