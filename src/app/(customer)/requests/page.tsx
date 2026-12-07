import Link from "next/link";
import { ProductRequestStatus } from "@prisma/client";
import { ClipboardList, PlusCircle } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { isDeadlineApproaching } from "@/lib/date";
import { toPersianDigits } from "@/lib/utils/digits";
import { REQUEST_STATUS_META, PURCHASE_PRIORITY_META } from "@/modules/requests/labels";
import { getCustomerRequests } from "@/server/services/request.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { JalaliDate } from "@/components/shared/jalali-date";
import { PriceDisplay } from "@/components/shared/price-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

const FILTER_TABS: Array<{ label: string; value?: ProductRequestStatus }> = [
  { label: "همه" },
  { label: "ثبت‌شده", value: ProductRequestStatus.SUBMITTED },
  { label: "در حال تأمین", value: ProductRequestStatus.SOURCING },
  { label: "دارای پیشنهاد", value: ProductRequestStatus.OFFERED },
  { label: "نیازمند اطلاعات", value: ProductRequestStatus.NEEDS_INFORMATION },
  { label: "پیش‌نویس", value: ProductRequestStatus.DRAFT },
];

export default async function CustomerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const auth = await requireAuthContext();
  const { status } = await searchParams;
  const activeStatus =
    status &&
    Object.values(ProductRequestStatus).includes(status as ProductRequestStatus)
      ? (status as ProductRequestStatus)
      : undefined;

  const requests = await getCustomerRequests(auth, activeStatus);

  return (
    <>
      <TopAppBar
        title="درخواست‌های من"
        backHref="/dashboard"
        action={
          <Link href="/requests/new">
            <Button size="sm">
              <PlusCircle className="h-4 w-4" />
              جدید
            </Button>
          </Link>
        }
      />

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const isSelected = tab.value === activeStatus;
            const href = tab.value
              ? `/requests?status=${tab.value}`
              : "/requests";
            return (
              <Link
                key={tab.label}
                href={href}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  isSelected
                    ? "border-[#2481cc] bg-[#2481cc] text-white"
                    : "border-[var(--border-hairline)] bg-white text-[var(--text-secondary)]",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {requests.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="درخواستی یافت نشد"
            description="اولین درخواست تأمین کالای خود را ثبت کنید تا کارشناسان جستینو بهترین گزینه‌ها را پیدا کنند."
            action={
              <Link href="/requests/new">
                <Button size="sm">ثبت درخواست جدید</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const statusMeta = REQUEST_STATUS_META[req.status];
              const priorityMeta = PURCHASE_PRIORITY_META[req.priority];
              const approaching =
                req.deadlineAt !== null && isDeadlineApproaching(req.deadlineAt);

              return (
                <Link key={req.id} href={`/requests/${req.id}`} className="block">
                  <Card className="transition-colors hover:border-[#2481cc]/50">
                    <CardContent className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                            {req.title}
                          </h2>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {req.category.name}
                            {req.subcategory ? ` / ${req.subcategory.name}` : ""}
                          </p>
                        </div>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span dir="ltr" className="font-mono text-[11px]">
                          {req.requestCode}
                        </span>
                        <span>تعداد: {toPersianDigits(req.quantity)}</span>
                        <span>اولویت: {priorityMeta.label}</span>
                        {req.budgetMaxRial !== null && (
                          <span>
                            بودجه تا <PriceDisplay amountRial={req.budgetMaxRial} />
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
                        <JalaliDate value={req.createdAt} withTime />
                        <div className="flex items-center gap-2">
                          {approaching && (
                            <Badge tone="warning">نزدیک به مهلت</Badge>
                          )}
                          {req._count.offers > 0 && (
                            <Badge tone="success">
                              {toPersianDigits(req._count.offers)} پیشنهاد
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
