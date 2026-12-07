import { requireAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/server/policies/rbac";
import { listUsersForAdmin } from "@/server/services/user.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { UsersManager } from "@/components/admin/users-manager";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const auth = await requireAuthContext();
  const { search } = await searchParams;
  const users = await listUsersForAdmin(auth, search);
  const canManageRoles = hasPermission(auth, "roles.manage");

  return (
    <>
      <TopAppBar title="مدیریت کاربران و نقش‌ها" />
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <Card>
          <CardContent className="p-4">
            <form method="GET" className="flex gap-2">
              <input
                name="search"
                defaultValue={search ?? ""}
                placeholder="جست‌وجوی نام، موبایل یا ایمیل..."
                className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] px-3 text-xs focus:border-[#2481cc] focus:outline-none"
              />
              <Button type="submit" size="sm">
                جست‌وجو
              </Button>
            </form>
          </CardContent>
        </Card>

        <UsersManager
          canManageRoles={canManageRoles}
          users={users.map((u) => ({
            id: u.id,
            phone: u.phone,
            fullName: u.fullName,
            isBanned: u.isBanned,
            roles: u.roles.map((r) => r.role),
            requestsCount: u._count.requests,
            ordersCount: u._count.orders,
          }))}
        />
      </main>
    </>
  );
}
