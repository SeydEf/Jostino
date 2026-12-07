import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface TopAppBarProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  action?: React.ReactNode;
  className?: string;
}

export function TopAppBar({
  title,
  subtitle,
  backHref,
  action,
  className,
}: TopAppBarProps) {
  return (
    <header
      className={cn(
        "safe-top sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white/95 backdrop-blur-sm",
        className,
      )}
    >
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {backHref && (
            <Link
              href={backHref}
              aria-label="بازگشت"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-slate-100"
            >
              <ArrowRight className="h-5 w-5" />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-[var(--text-primary)]">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-xs text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}
