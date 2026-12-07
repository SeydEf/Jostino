import { ProductRequestStatus } from "@prisma/client";
import { requireAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { REQUEST_STATUS_META } from "@/modules/requests/labels";
import { listAdminRequests } from "@/server/services/admin-request.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AdminRequestsTable,
  type AdminRequestRow,
} from "@/components/admin/requests-table";

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    status?: string;
    categoryId?: string;
    sortBy?: string;
    assignedToMe?: string;
  }>;
}) {
  const auth = await requireAuthContext();
  const sp = await searchParams;

  const statusFilter =
    sp.status &&
    Object.values(ProductRequestStatus).includes(
      sp.status as ProductRequestStatus,
    )
      ? (sp.status as ProductRequestStatus)
      : undefined;

  const sortBy =
    sp.sortBy === "priority" || sp.sortBy === "deadline" ? sp.sortBy : "newest";

  const [requests, categories] = await Promise.all([
    listAdminRequests(auth, {
      search: sp.search,
      status: statusFilter,
      categoryId: sp.categoryId || undefined,
      assignedToId: sp.assignedToMe === "true" ? auth.userId : undefined,
      sortBy,
    }),
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: { displayOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const rows: AdminRequestRow[] = requests.map((r) => ({
    id: r.id,
    requestCode: r.requestCode,
    title: r.title,
    status: r.status,
    priority: r.priority,
    quantity: r.quantity,
    createdAt: r.createdAt.toISOString(),
    deadlineAt: r.deadlineAt ? r.deadlineAt.toISOString() : null,
    categoryName: r.category.name,
    customerLabel: r.user.fullName ?? r.user.phone,
    specialistLabel: r.assignedTo
      ? (r.assignedTo.fullName ?? r.assignedTo.phone)
      : null,
    offersCount: r._count.offers,
  }));

  return (
    <>
      <TopAppBar title="مدیریت درخواست‌های تأمین" />
      <main className="mx-auto max-w-6xl space-y-4 p-4">
        <Card>
          <CardContent className="p-4">
            <form
              method="GET"
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                name="search"
                defaultValue={sp.search ?? ""}
                placeholder="جست‌وجو (کد، عنوان، موبایل)..."
                className="min-h-10 rounded-xl border border-[var(--border-hairline)] px-3 text-xs focus:border-[#2481cc] focus:outline-none"
              />
              <select
                name="categoryId"
                defaultValue={sp.categoryId ?? ""}
                className="min-h-10 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-xs"
              >
                <option value="">همه دسته‌بندی‌ها</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                name="status"
                defaultValue={sp.status ?? ""}
                className="min-h-10 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-xs"
              >
                <option value="">همه وضعیت‌ها</option>
                {(
                  Object.keys(REQUEST_STATUS_META) as ProductRequestStatus[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {REQUEST_STATUS_META[st].label}
                  </option>
                ))}
              </select>
              <select
                name="sortBy"
                defaultValue={sortBy}
                className="min-h-10 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-xs"
              >
                <option value="newest">جدیدترین</option>
                <option value="priority">اولویت خرید</option>
                <option value="deadline">نزدیک‌ترین مهلت</option>
              </select>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="assignedToMe"
                    value="true"
                    defaultChecked={sp.assignedToMe === "true"}
                  />
                  <span>درخواست‌های من</span>
                </label>
                <Button type="submit" size="sm" className="mr-auto">
                  اعمال فیلتر
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <AdminRequestsTable rows={rows} />
      </main>
    </>
  );
}
