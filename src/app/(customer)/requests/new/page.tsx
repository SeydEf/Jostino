import { requireAuthContext } from "@/lib/auth/session";
import { getActiveCatalogTree } from "@/server/services/catalog.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { NewRequestWizard } from "@/components/requests/new-request-wizard";

export default async function NewRequestPage() {
  await requireAuthContext();
  const categories = await getActiveCatalogTree();

  return (
    <>
      <TopAppBar title="ثبت درخواست تأمین کالا" backHref="/requests" />
      <main className="mx-auto max-w-2xl p-4">
        <NewRequestWizard categories={categories} />
      </main>
    </>
  );
}
