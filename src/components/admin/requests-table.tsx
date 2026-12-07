"use client";

import * as React from "react";
import Link from "next/link";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ProductRequestStatus, PurchasePriority } from "@prisma/client";
import { toPersianDigits } from "@/lib/utils/digits";
import {
  PURCHASE_PRIORITY_META,
  REQUEST_STATUS_META,
} from "@/modules/requests/labels";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { JalaliDate } from "@/components/shared/jalali-date";

export interface AdminRequestRow {
  id: string;
  requestCode: string;
  title: string;
  status: ProductRequestStatus;
  priority: PurchasePriority;
  quantity: number;
  createdAt: string;
  deadlineAt: string | null;
  categoryName: string;
  customerLabel: string;
  specialistLabel: string | null;
  offersCount: number;
}

const columnHelper = createColumnHelper<AdminRequestRow>();

const columns = [
  columnHelper.accessor("requestCode", {
    header: "کد",
    cell: (info) => (
      <span dir="ltr" className="font-mono text-xs text-[var(--text-secondary)]">
        {info.getValue()}
      </span>
    ),
  }),
  columnHelper.accessor("title", {
    header: "عنوان و دسته‌بندی",
    cell: (info) => (
      <div>
        <Link
          href={`/admin/requests/${info.row.original.id}`}
          className="font-semibold text-[#2481cc] hover:underline"
        >
          {info.getValue()}
        </Link>
        <p className="text-[11px] text-[var(--text-muted)]">
          {info.row.original.categoryName}
        </p>
      </div>
    ),
  }),
  columnHelper.accessor("customerLabel", {
    header: "مشتری",
  }),
  columnHelper.accessor("priority", {
    header: "اولویت",
    cell: (info) => PURCHASE_PRIORITY_META[info.getValue()].label,
  }),
  columnHelper.accessor("specialistLabel", {
    header: "کارشناس",
    cell: (info) => info.getValue() ?? "تخصیص‌نیافته",
  }),
  columnHelper.accessor("status", {
    header: "وضعیت",
    cell: (info) => {
      const meta = REQUEST_STATUS_META[info.getValue()];
      return <Badge tone={meta.tone}>{meta.label}</Badge>;
    },
  }),
  columnHelper.accessor("offersCount", {
    header: "پیشنهاد",
    cell: (info) => toPersianDigits(info.getValue()),
  }),
  columnHelper.accessor("createdAt", {
    header: "تاریخ ثبت",
    cell: (info) => <JalaliDate value={info.getValue()} />,
  }),
];

export function AdminRequestsTable({ rows }: { rows: AdminRequestRow[] }) {
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-xs text-[var(--text-muted)]">
          درخواستی با فیلترهای انتخاب‌شده یافت نشد.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {rows.map((row) => {
          const meta = REQUEST_STATUS_META[row.status];
          return (
            <Link
              key={row.id}
              href={`/admin/requests/${row.id}`}
              className="block"
            >
              <Card>
                <CardContent className="space-y-2 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{row.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {row.categoryName} • {row.customerLabel}
                      </p>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span dir="ltr" className="font-mono">
                      {row.requestCode}
                    </span>
                    <span>
                      {row.specialistLabel
                        ? `کارشناس: ${row.specialistLabel}`
                        : "بدون کارشناس"}
                    </span>
                    <span>{toPersianDigits(row.offersCount)} پیشنهاد</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Desktop TanStack Table */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-slate-50 text-[var(--text-secondary)]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 font-semibold">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
