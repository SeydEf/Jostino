import Link from "next/link";
import { PackageCheck } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default async function OrdersPlaceholderPage() {
  await requireAuthContext();
  return (
    <>
      <TopAppBar title="سفارش‌های من" backHref="/dashboard" />
      <main className="mx-auto max-w-3xl p-4">
        <EmptyState
          icon={<PackageCheck className="h-6 w-6" />}
          title="ماژول سفارش‌ها در فاز ۴ تکمیل می‌شود"
          description="پس از پیاده‌سازی پیشنهادها، پرداخت و تحویل در فازهای ۳ تا ۵، تمام سفارش‌های شما اینجا نمایش داده می‌شوند."
          action={
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                بازگشت به داشبورد
              </Button>
            </Link>
          }
        />
      </main>
    </>
  );
}
