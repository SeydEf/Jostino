import Link from "next/link";
import {
  AlertCircle,
  ClipboardList,
  PackageCheck,
  PlusCircle,
  Shield,
  Sparkles,
} from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { toPersianDigits } from "@/lib/utils/digits";
import { REQUEST_STATUS_META } from "@/modules/requests/labels";
import { isStaff } from "@/server/policies/rbac";
import { getCustomerDashboardSummary } from "@/server/services/request.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { LogoutButton } from "@/components/shared/logout-button";
import { JalaliDate } from "@/components/shared/jalali-date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function CustomerDashboardPage() {
  const auth = await requireAuthContext();
  const staff = isStaff(auth);
  const { counts, recentRequests } = await getCustomerDashboardSummary(auth);

  return (
    <>
      <TopAppBar
        title="داشبورد جستینو"
        subtitle={auth.fullName ?? toPersianDigits(auth.phone)}
        action={<LogoutButton className="md:hidden" />}
      />

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  خوش آمدید{auth.fullName ? `، ${auth.fullName}` : ""}
                </h2>
                <Badge tone="info">حساب فعال</Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                شماره موبایل: {toPersianDigits(auth.phone)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {staff && (
                <Link href="/admin" className="md:hidden">
                  <Button variant="secondary" size="sm">
                    <Shield className="h-4 w-4" />
                    پنل مدیریت
                  </Button>
                </Link>
              )}
              <Link href="/requests/new">
                <Button size="sm">
                  <PlusCircle className="h-4 w-4" />
                  ثبت درخواست جدید
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4fc] text-[#2481cc]">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">درخواست‌های فعال</p>
                <p className="text-lg font-bold tabular-nums-fa">
                  {toPersianDigits(counts.activeRequestsCount)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">دارای پیشنهاد</p>
                <p className="text-lg font-bold tabular-nums-fa">
                  {toPersianDigits(counts.offeredRequestsCount)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">نیازمند پاسخ شما</p>
                <p className="text-lg font-bold tabular-nums-fa">
                  {toPersianDigits(counts.needsInfoCount)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">سفارش‌های جاری</p>
                <p className="text-lg font-bold tabular-nums-fa">
                  {toPersianDigits(counts.activeOrdersCount)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">آخرین درخواست‌ها</h3>
            <Link
              href="/requests"
              className="text-xs font-medium text-[#2481cc] hover:underline"
            >
              مشاهده همه
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-hairline)] p-0">
            {recentRequests.length === 0 ? (
              <p className="p-4 text-center text-xs text-[var(--text-muted)]">
                هنوز درخواستی ثبت نکرده‌اید.
              </p>
            ) : (
              recentRequests.map((req) => {
                const meta = REQUEST_STATUS_META[req.status];
                return (
                  <Link
                    key={req.id}
                    href={`/requests/${req.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{req.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {req.category.name} • <JalaliDate value={req.updatedAt} />
                      </p>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
