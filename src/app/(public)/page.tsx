import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { getCurrentAuth } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "۱. ثبت درخواست دقیق",
    desc: "مشخصات کالای موردنظر، بودجه، اولویت و مهلت خود را در چند مرحله ساده ثبت کنید.",
    icon: ClipboardList,
  },
  {
    title: "۲. جست‌وجو و تأمین تخصصی",
    desc: "کارشناسان تأمین کالا گزینه‌های اصلی، جایگزین و اقتصادی را از منابع معتبر پیدا می‌کنند.",
    icon: Layers,
  },
  {
    title: "۳. مقایسه و انتخاب پیشنهاد",
    desc: "پیشنهادها را بر اساس قیمت نهایی، اصالت، گارانتی و امتیاز تطابق کنار هم مقایسه کنید.",
    icon: CheckCircle2,
  },
  {
    title: "۴. پرداخت امن و تحویل",
    desc: "پرداخت کامل یا بیعانه انجام دهید و کالا را با ارسال پستی یا تحویل حضوری دریافت کنید.",
    icon: ShieldCheck,
  },
];

export default async function LandingPage() {
  const [auth, categories] = await Promise.all([
    getCurrentAuth(),
    prisma.category.findMany({
      where: { parentId: null, isActive: true },
      orderBy: { displayOrder: "asc" },
      select: { id: true, name: true, description: true, slug: true },
    }),
  ]);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="text-lg font-bold text-[#2481cc]">
            جستینو
          </Link>
          <div className="flex items-center gap-2">
            {auth ? (
              <Link href="/dashboard">
                <Button size="sm">پنل کاربری</Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button size="sm">ورود / ثبت‌نام</Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <section className="rounded-3xl border border-[var(--border-hairline)] bg-white p-6 md:p-10">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex rounded-full bg-[#eaf4fc] px-3 py-1 text-xs font-medium text-[#1d6fb3]">
              پلتفرم هوشمند تأمین کالا (Product Sourcing)
            </span>
            <h1 className="text-2xl font-bold leading-snug text-[var(--text-primary)] md:text-3xl">
              کالای موردنظرتان را پیدا نمی‌کنید؟ مشخصات را ثبت کنید، ما تأمین می‌کنیم.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              جستینو یک فروشگاه معمولی نیست؛ تیم تأمین ما درخواست دقیق شما را بررسی کرده و چند پیشنهاد شفاف (اصلی، اقتصادی یا جایگزین) با قیمت و زمان تحویل مشخص به شما ارائه می‌دهد.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href={auth ? "/requests/new" : "/login?next=/requests/new"}>
                <Button size="lg">
                  <span>ثبت درخواست تأمین کالا</span>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
              <Link href={auth ? "/dashboard" : "/login"}>
                <Button variant="outline" size="lg">
                  پیگیری درخواست‌ها
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            دسته‌بندی‌های فعال تأمین کالا
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((cat) => (
              <Card key={cat.id}>
                <CardContent className="p-4">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {cat.name}
                  </h3>
                  {cat.description && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                      {cat.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            جستینو چطور کار می‌کند؟
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.title}>
                  <CardContent className="flex items-start gap-3 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eaf4fc] text-[#2481cc]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        {step.desc}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
