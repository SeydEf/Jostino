"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Home,
  PackageCheck,
  PlusCircle,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { href: "/dashboard", label: "خانه", icon: Home },
  { href: "/requests", label: "درخواست‌ها", icon: ClipboardList },
  { href: "/requests/new", label: "ثبت جدید", icon: PlusCircle, highlight: true },
  { href: "/orders", label: "سفارش‌ها", icon: PackageCheck },
  { href: "/profile", label: "پروفایل", icon: User },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="منوی اصلی"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-hairline)] bg-white md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              item.href !== "/requests" &&
              pathname.startsWith(item.href)) ||
            (item.href === "/requests" &&
              pathname.startsWith("/requests") &&
              !pathname.startsWith("/requests/new"));
          const Icon = item.icon;
          const isHighlight = "highlight" in item && item.highlight;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                isActive
                  ? "text-[#2481cc]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5",
                  isHighlight && !isActive && "text-[#2481cc]",
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
