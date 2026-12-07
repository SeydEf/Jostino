import { formatJalaliDate, formatJalaliDateTime } from "@/lib/date";
import { cn } from "@/lib/utils/cn";

export function JalaliDate({
  value,
  withTime = false,
  numeric = false,
  className,
}: {
  value: Date | string;
  withTime?: boolean;
  numeric?: boolean;
  className?: string;
}) {
  const formatted = withTime
    ? formatJalaliDateTime(value, { numeric })
    : formatJalaliDate(value, { numeric });

  return <time className={cn("tabular-nums-fa", className)}>{formatted}</time>;
}
