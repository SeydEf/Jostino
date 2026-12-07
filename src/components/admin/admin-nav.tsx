"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const ADMIN_LINKS = [
  { href: "/admin", label: "نمای کلی", icon: LayoutDashboard, exact: true },
  { href: "/admin/requests", label: "درخواست‌ها", icon: ClipboardList },
  { href: "/admin/specialists", label: "کارشناسان", icon: UserCheck },
  { href: "/admin/catalog", label: "کاتالوگ و فرم‌ساز", icon: FolderTree },
  { href: "/admin/users", label: "کاربران", icon: Users },
] as const;

export function AdminSidebarNav() {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-1 p-3 text-sm">
      {ADMIN_LINKS.map((item) => {
        const active =
          "exact" in item && item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-medium transition-colors",
              active
                ? "bg-[#eaf4fc] text-[#1d6fb3]"
                : "text-[var(--text-secondary)] hover:bg-slate-100",
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminMobileNav() {
  const pathname = usePathname();
  return (
    <div className="flex gap-2 overflow-x-auto border-b border-[var(--border-hairline)] bg-white px-4 py-2 md:hidden">
      {ADMIN_LINKS.map((item) => {
        const active =
          "exact" in item && item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium",
              active
                ? "border-[#2481cc] bg-[#2481cc] text-white"
                : "border-[var(--border-hairline)] bg-white text-[var(--text-secondary)]",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
