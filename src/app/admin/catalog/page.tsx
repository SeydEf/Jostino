import { requireAuthContext } from "@/lib/auth/session";
import { listAllCategoriesForAdmin } from "@/server/services/catalog.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { CatalogManager } from "@/components/admin/catalog-manager";

export default async function AdminCatalogPage() {
  const auth = await requireAuthContext();
  const categories = await listAllCategoriesForAdmin(auth);

  return (
    <>
      <TopAppBar title="مدیریت دسته‌بندی‌ها و فرم‌ساز پویا" />
      <main className="mx-auto max-w-6xl p-4">
        <CatalogManager categories={categories} />
      </main>
    </>
  );
}
