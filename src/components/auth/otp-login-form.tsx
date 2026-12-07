"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toPersianDigits } from "@/lib/utils/digits";

export function OtpLoginForm({ redirectTo }: { redirectTo?: string }) {
  const router = useRouter();
  const [step, setStep] = React.useState<"phone" | "code">("phone");
  const [phone, setPhone] = React.useState("");
  const [code, setCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);
  const [mockDebugCode, setMockDebugCode] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ارسال کد تأیید.");
        if (typeof data.retryAfterSeconds === "number") {
          setCooldown(data.retryAfterSeconds);
        }
        return;
      }
      setCooldown(data.cooldownSeconds ?? 60);
      setMockDebugCode(
        data.isMockProvider && data.debugCode ? data.debugCode : null,
      );
      setStep("code");
    } catch {
      setError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "کد تأیید معتبر نیست.");
        return;
      }

      const roles: string[] = data.user?.roles ?? [];
      const isStaffUser = roles.some((r) =>
        ["OPERATOR", "SUPPORT", "ADMIN", "SUPER_ADMIN"].includes(r),
      );

      const target =
        redirectTo && redirectTo.startsWith("/")
          ? redirectTo
          : isStaffUser
            ? "/admin"
            : "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      setError("خطا در تأیید کد. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eaf4fc] text-[#2481cc]">
            {step === "phone" ? (
              <Smartphone className="h-7 w-7" />
            ) : (
              <KeyRound className="h-7 w-7" />
            )}
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            {step === "phone" ? "ورود به جستینو" : "تأیید شماره موبایل"}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {step === "phone"
              ? "شماره موبایل خود را برای دریافت کد یک‌بارمصرف وارد کنید."
              : `کد ۶ رقمی ارسال‌شده به شماره ${toPersianDigits(phone)} را وارد کنید.`}
          </p>
        </div>

        {step === "phone" ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <Input
              label="شماره موبایل"
              type="tel"
              inputMode="tel"
              dir="ltr"
              placeholder="09123456789"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={error ?? undefined}
              required
              autoFocus
            />
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
            >
              دریافت کد تأیید
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {mockDebugCode && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <span className="font-semibold">حالت توسعه (Mock SMS): </span>
                کد تأیید شما:{" "}
                <span dir="ltr" className="font-mono font-bold tracking-widest">
                  {mockDebugCode}
                </span>
              </div>
            )}

            <Input
              label="کد ۶ رقمی"
              type="text"
              inputMode="numeric"
              dir="ltr"
              maxLength={6}
              placeholder="123456"
              className="text-center text-lg font-semibold tracking-[0.4em]"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              error={error ?? undefined}
              required
              autoFocus
            />

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
            >
              تأیید و ورود
            </Button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError(null);
                  setMockDebugCode(null);
                }}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                تغییر شماره
              </button>

              {cooldown > 0 ? (
                <span className="text-[var(--text-muted)]">
                  ارسال مجدد تا {toPersianDigits(cooldown)} ثانیه دیگر
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="font-medium text-[#2481cc] hover:underline"
                >
                  ارسال مجدد کد
                </button>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
