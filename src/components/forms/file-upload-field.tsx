"use client";

import * as React from "react";
import { FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { toPersianDigits } from "@/lib/utils/digits";

export interface UploadedFileItem {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export function FileUploadField({
  value,
  onChange,
  maxFiles = 5,
  label,
  helperText,
  error,
}: {
  value: UploadedFileItem[];
  onChange: (files: UploadedFileItem[]) => void;
  maxFiles?: number;
  label?: string;
  helperText?: string;
  error?: string;
}) {
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploadError(null);
    const remainingSlots = maxFiles - value.length;
    if (remainingSlots <= 0) {
      setUploadError(`حداکثر ${toPersianDigits(maxFiles)} فایل مجاز است.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    setUploading(true);
    try {
      const uploaded: UploadedFileItem[] = [];
      for (const file of selected) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/files/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          setUploadError(data.error ?? "خطا در آپلود فایل.");
          break;
        }
        uploaded.push(data);
      }
      if (uploaded.length > 0) {
        onChange([...value, ...uploaded]);
      }
    } catch {
      setUploadError("خطا در ارتباط با سرور هنگام آپلود.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      {label && (
        <span className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
      )}

      <div className="flex flex-wrap gap-2">
        {value.map((item) => {
          const isImage = item.mimeType.startsWith("image/");
          return (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-slate-50 px-2.5 py-2 text-xs"
            >
              {isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.url}
                  alt={item.originalName}
                  className="h-9 w-9 rounded-lg object-cover"
                />
              ) : (
                <FileText className="h-5 w-5 text-[#2481cc]" />
              )}
              <span className="max-w-32 truncate text-[var(--text-primary)]">
                {item.originalName}
              </span>
              <button
                type="button"
                aria-label="حذف فایل"
                onClick={() =>
                  onChange(value.filter((f) => f.id !== item.id))
                }
                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}

        {value.length < maxFiles && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-[#2481cc]/50 bg-[#eaf4fc]/50 px-3.5 py-2 text-xs font-medium text-[#1d6fb3] hover:bg-[#eaf4fc]",
              uploading && "opacity-60",
            )}
          >
            {uploading ? (
              <Upload className="h-4 w-4 animate-bounce" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            <span>{uploading ? "در حال آپلود..." : "افزودن تصویر یا PDF"}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        multiple={maxFiles > 1}
        className="hidden"
        onChange={handleFilesSelected}
      />

      {error || uploadError ? (
        <p className="text-xs text-rose-600">{error ?? uploadError}</p>
      ) : helperText ? (
        <p className="text-xs text-[var(--text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}
