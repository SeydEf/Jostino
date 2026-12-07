import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAuth } from "@/lib/auth/session";
import { isStaff } from "@/server/policies/rbac";
import { BottomNav } from "@/components/shared/bottom-nav";
import { LogoutButton } from "@/components/shared/logout-button";

export const dynamic = "force-dynamic";

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect("/login");
  }

  const staff = isStaff(auth);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-20 md:pb-8">
      <div className="hidden border-b border-[var(--border-hairline)] bg-white md:block">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-lg font-bold text-[#2481cc]">
              جستینو
            </Link>
            <nav className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
              <Link href="/dashboard" className="hover:text-[var(--text-primary)]">
                داشبورد
              </Link>
              <Link href="/requests" className="hover:text-[var(--text-primary)]">
                درخواست‌های من
              </Link>
              <Link href="/offers" className="hover:text-[var(--text-primary)]">
                پیشنهادها
              </Link>
              <Link
                href="/requests/new"
                className="font-medium text-[#2481cc]"
              >
                + ثبت درخواست جدید
              </Link>
              <Link href="/orders" className="hover:text-[var(--text-primary)]">
                سفارش‌ها
              </Link>
              <Link href="/profile" className="hover:text-[var(--text-primary)]">
                پروفایل
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {staff && (
              <Link
                href="/admin"
                className="rounded-xl bg-[#eaf4fc] px-3 py-1.5 text-xs font-medium text-[#1d6fb3]"
              >
                پنل مدیریت
              </Link>
            )}
            <LogoutButton />
          </div>
        </div>
      </div>

      {children}
      <BottomNav />
    </div>
  );
}
