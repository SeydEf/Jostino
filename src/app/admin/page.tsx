import { requireAuthContext } from "@/lib/auth/session";
import { toPersianDigits } from "@/lib/utils/digits";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { LogoutButton } from "@/components/shared/logout-button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function AdminDashboardPage() {
  const auth = await requireAuthContext();

  return (
    <>
      <TopAppBar
        title="پنل مدیریت جستینو"
        subtitle={auth.fullName ?? toPersianDigits(auth.phone)}
        action={<LogoutButton className="md:hidden" />}
      />
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="text-base font-bold">زیرساخت پایه و کنترل دسترسی</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                نقش‌های فعال: {auth.roles.join("، ")}
              </p>
            </div>
            <Badge tone="success">RBAC فعال</Badge>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
