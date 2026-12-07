"use client";

import * as React from "react";
import { AttributeFieldType } from "@prisma/client";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { toPersianDigits } from "@/lib/utils/digits";
import { formatJalaliDate } from "@/lib/date";
import type { DynamicAttributeDTO } from "@/modules/catalog/types";
import { Input } from "@/components/ui/input";
import {
  FileUploadField,
  type UploadedFileItem,
} from "@/components/forms/file-upload-field";

interface DynamicFieldRendererProps {
  attribute: DynamicAttributeDTO;
  value: unknown;
  onChange: (value: unknown) => void;
  uploadedFilesMap?: Record<string, UploadedFileItem>;
  onFilesUploaded?: (files: UploadedFileItem[]) => void;
  error?: string;
}

export function DynamicFieldRenderer({
  attribute,
  value,
  onChange,
  uploadedFilesMap = {},
  onFilesUploaded,
  error,
}: DynamicFieldRendererProps) {
  const cfg = attribute.validationConfig ?? {};
  const labelText = attribute.isRequired
    ? `${attribute.title} *`
    : attribute.title;

  switch (attribute.fieldType) {
    case AttributeFieldType.TEXT:
      return (
        <Input
          label={labelText}
          helperText={attribute.description ?? undefined}
          error={error}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case AttributeFieldType.TEXTAREA:
      return (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </label>
          <textarea
            rows={3}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className={cn(
              "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-400 focus:border-[#2481cc] focus:outline-none",
              error ? "border-rose-500" : "border-[var(--border-hairline)]",
            )}
          />
          {error ? (
            <p className="text-xs text-rose-600">{error}</p>
          ) : attribute.description ? (
            <p className="text-xs text-[var(--text-muted)]">
              {attribute.description}
            </p>
          ) : null}
        </div>
      );

    case AttributeFieldType.NUMBER:
      return (
        <Input
          label={labelText}
          type="text"
          inputMode="numeric"
          dir="ltr"
          helperText={attribute.description ?? undefined}
          error={error}
          value={
            value === undefined || value === null ? "" : String(value)
          }
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case AttributeFieldType.SELECT:
      return (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </label>
          <select
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value || undefined)}
            className={cn(
              "min-h-11 w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[#2481cc] focus:outline-none",
              error ? "border-rose-500" : "border-[var(--border-hairline)]",
            )}
          >
            <option value="">انتخاب کنید...</option>
            {attribute.options.map((opt) => (
              <option key={opt.id} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {error ? (
            <p className="text-xs text-rose-600">{error}</p>
          ) : attribute.description ? (
            <p className="text-xs text-[var(--text-muted)]">
              {attribute.description}
            </p>
          ) : null}
        </div>
      );

    case AttributeFieldType.RADIO:
      return (
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </span>
          <div className="grid gap-2 sm:grid-cols-2">
            {attribute.options.map((opt) => {
              const selected = value === opt.value;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange(opt.value)}
                  className={cn(
                    "flex min-h-11 items-center justify-between rounded-xl border px-3.5 py-2.5 text-right text-sm transition-colors",
                    selected
                      ? "border-[#2481cc] bg-[#eaf4fc] font-medium text-[#1d6fb3]"
                      : "border-[var(--border-hairline)] bg-white text-[var(--text-primary)] hover:bg-slate-50",
                  )}
                >
                  <span>{opt.label}</span>
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full border",
                      selected
                        ? "border-[#2481cc] bg-[#2481cc] text-white"
                        : "border-slate-300",
                    )}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      );

    case AttributeFieldType.MULTI_SELECT:
    case AttributeFieldType.CHECKBOX: {
      if (
        attribute.fieldType === AttributeFieldType.CHECKBOX &&
        attribute.options.length === 0
      ) {
        const checked = Boolean(value);
        return (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onChange(!checked)}
              className={cn(
                "flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm",
                checked
                  ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                  : "border-[var(--border-hairline)] bg-white",
              )}
            >
              <span>{labelText}</span>
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-md border",
                  checked
                    ? "border-[#2481cc] bg-[#2481cc] text-white"
                    : "border-slate-300",
                )}
              >
                {checked && <Check className="h-3.5 w-3.5" />}
              </span>
            </button>
            {error && <p className="text-xs text-rose-600">{error}</p>}
          </div>
        );
      }

      const selectedList = Array.isArray(value)
        ? (value as string[])
        : [];
      return (
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </span>
          <div className="flex flex-wrap gap-2">
            {attribute.options.map((opt) => {
              const active = selectedList.includes(opt.value);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? selectedList.filter((v) => v !== opt.value)
                      : [...selectedList, opt.value];
                    onChange(next);
                  }}
                  className={cn(
                    "min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                      : "border-[var(--border-hairline)] bg-white text-[var(--text-secondary)] hover:bg-slate-50",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      );
    }

    case AttributeFieldType.BOOLEAN:
      return (
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { val: true, label: "بله" },
              { val: false, label: "خیر" },
            ].map((opt) => {
              const active = value === opt.val;
              return (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => onChange(opt.val)}
                  className={cn(
                    "min-h-11 rounded-xl border text-sm font-medium transition-colors",
                    active
                      ? "border-[#2481cc] bg-[#eaf4fc] text-[#1d6fb3]"
                      : "border-[var(--border-hairline)] bg-white text-[var(--text-secondary)]",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      );

    case AttributeFieldType.DATE: {
      const strVal = typeof value === "string" ? value : "";
      const jalaliHint =
        strVal && !Number.isNaN(Date.parse(strVal))
          ? `تاریخ شمسی: ${formatJalaliDate(strVal)}`
          : attribute.description ?? undefined;

      return (
        <Input
          label={labelText}
          type="date"
          dir="ltr"
          helperText={jalaliHint}
          error={error}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    case AttributeFieldType.RANGE: {
      const min = cfg.min ?? 0;
      const max = cfg.max ?? 100;
      const step = cfg.step ?? 1;
      const numVal = typeof value === "number" ? value : min;

      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {labelText}
            </span>
            <span className="font-semibold text-[#2481cc] tabular-nums-fa">
              {toPersianDigits(numVal)} {cfg.unit ?? ""}
            </span>
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={numVal}
            onChange={(e) => onChange(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-[#2481cc]"
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      );
    }

    case AttributeFieldType.COLOR: {
      const hex =
        typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
          ? value
          : "#2481cc";
      return (
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            {labelText}
          </span>
          <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-white px-3 py-2">
            <input
              type="color"
              value={hex}
              onChange={(e) => onChange(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
            />
            <span dir="ltr" className="font-mono text-xs text-[var(--text-secondary)]">
              {typeof value === "string" && value ? value : "انتخاب رنگ"}
            </span>
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      );
    }

    case AttributeFieldType.FILE_UPLOAD: {
      const fileIds = Array.isArray(value) ? (value as string[]) : [];
      const currentFiles = fileIds
        .map((id) => uploadedFilesMap[id])
        .filter((f): f is UploadedFileItem => Boolean(f));

      return (
        <FileUploadField
          label={labelText}
          helperText={attribute.description ?? undefined}
          maxFiles={cfg.maxFiles ?? 5}
          value={currentFiles}
          error={error}
          onChange={(nextFiles) => {
            onFilesUploaded?.(nextFiles);
            onChange(nextFiles.map((f) => f.id));
          }}
        />
      );
    }
  }
}
