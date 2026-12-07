import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAuth } from "@/lib/auth/session";
import { isStaff } from "@/server/policies/rbac";
import { OtpLoginForm } from "@/components/auth/otp-login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const auth = await getCurrentAuth();
  if (auth) {
    redirect(isStaff(auth) ? "/admin" : "/dashboard");
  }

  const { next } = await searchParams;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="mb-6 text-center">
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-[#2481cc]"
        >
          جستینو
        </Link>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          پلتفرم هوشمند ثبت درخواست و تأمین کالا
        </p>
      </div>

      <OtpLoginForm redirectTo={next} />
    </main>
  );
}
