import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentAuth } from "@/lib/auth/session";
import { isStaff } from "@/server/policies/rbac";
import { LogoutButton } from "@/components/shared/logout-button";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AdminMobileNav,
  AdminSidebarNav,
} from "@/components/admin/admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect("/login?next=/admin");
  }

  if (!isStaff(auth)) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <Card className="max-w-md">
          <CardContent className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-base font-bold">عدم دسترسی</h1>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              شما مجوز ورود به پنل مدیریت را ندارید.
            </p>
            <Link href="/dashboard" className="inline-block">
              <Button variant="outline" size="sm">
                بازگشت به پنل کاربری
              </Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] md:flex">
      <aside className="hidden w-64 shrink-0 border-l border-[var(--border-hairline)] bg-white md:flex md:flex-col">
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-hairline)] px-4">
          <Link href="/admin" className="text-base font-bold text-[#2481cc]">
            مدیریت جستینو
          </Link>
          <Link
            href="/dashboard"
            className="text-xs text-[var(--text-muted)] hover:text-[#2481cc]"
          >
            پنل مشتری
          </Link>
        </div>
        <AdminSidebarNav />
        <div className="border-t border-[var(--border-hairline)] p-3">
          <LogoutButton className="w-full justify-start" />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <AdminMobileNav />
        {children}
      </div>
    </div>
  );
}
