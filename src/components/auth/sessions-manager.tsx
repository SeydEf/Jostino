"use client";

import * as React from "react";
import { Laptop, Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JalaliDate } from "@/components/shared/jalali-date";

export interface SessionItem {
  id: string;
  deviceLabel: string | null;
  ipAddress: string | null;
  lastActiveAt: string;
  createdAt: string;
}

export function SessionsManager({
  initialSessions,
  currentSessionId,
}: {
  initialSessions: SessionItem[];
  currentSessionId: string;
}) {
  const [sessions, setSessions] = React.useState(initialSessions);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [revokingAll, setRevokingAll] = React.useState(false);

  async function revokeOne(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/auth/sessions/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function revokeOthers() {
    setRevokingAll(true);
    try {
      const res = await fetch("/api/auth/sessions", { method: "DELETE" });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id === currentSessionId));
      }
    } finally {
      setRevokingAll(false);
    }
  }

  const otherCount = sessions.filter((s) => s.id !== currentSessionId).length;

  return (
    <Card>
      <CardHeader>
        <div>
          <h2 className="text-sm font-semibold">دستگاه‌ها و نشست‌های فعال</h2>
          <p className="text-xs text-[var(--text-muted)]">
            مدیریت دستگاه‌هایی که به حساب شما وارد شده‌اند
          </p>
        </div>
        {otherCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            loading={revokingAll}
            onClick={revokeOthers}
          >
            خروج از سایر دستگاه‌ها
          </Button>
        )}
      </CardHeader>

      <CardContent className="divide-y divide-[var(--border-hairline)] p-0">
        {sessions.map((session) => {
          const isCurrent = session.id === currentSessionId;
          const isMobile =
            session.deviceLabel?.includes("موبایل") ||
            session.deviceLabel?.includes("آیفون");

          return (
            <div
              key={session.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[var(--text-secondary)]">
                  {isMobile ? (
                    <Smartphone className="h-5 w-5" />
                  ) : (
                    <Laptop className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">
                      {session.deviceLabel ?? "دستگاه وب"}
                    </span>
                    {isCurrent && <Badge tone="info">دستگاه فعلی</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    آخرین فعالیت: <JalaliDate value={session.lastActiveAt} withTime />
                    {session.ipAddress ? ` • IP: ${session.ipAddress}` : ""}
                  </p>
                </div>
              </div>

              {!isCurrent && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busyId === session.id}
                  onClick={() => revokeOne(session.id)}
                  aria-label="خروج از دستگاه"
                >
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
