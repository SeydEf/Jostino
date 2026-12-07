import { requireAuthContext } from "@/lib/auth/session";
import { toPersianDigits } from "@/lib/utils/digits";
import { listSpecialistsWithMetrics } from "@/server/services/admin-request.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminSpecialistsPage() {
  const auth = await requireAuthContext();
  const metrics = await listSpecialistsWithMetrics(auth);

  return (
    <>
      <TopAppBar title="عملکرد کارشناسان تأمین" />
      <main className="mx-auto max-w-5xl space-y-3 p-4">
        {metrics.map((sp) => (
          <Card key={sp.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-bold">
                  {sp.fullName ?? sp.phone}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {sp.roles.map((r) => (
                    <Badge key={r.code} tone="info">
                      {r.nameFa}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4 text-center text-xs">
                <div>
                  <p className="text-[var(--text-muted)]">کل تخصیص</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums-fa">
                    {toPersianDigits(sp.totalAssigned)}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">در جریان</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums-fa">
                    {toPersianDigits(sp.activeCount)}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">نرخ تبدیل</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700 tabular-nums-fa">
                    {toPersianDigits(sp.conversionRate)}٪
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">میانگین پاسخ</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums-fa">
                    {sp.avgHandlingHours !== null
                      ? `${toPersianDigits(sp.avgHandlingHours)} ساعت`
                      : "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </main>
    </>
  );
}
