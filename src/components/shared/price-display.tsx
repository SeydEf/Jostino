import { formatToman } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

export function PriceDisplay({
  amountRial,
  withUnit = true,
  className,
}: {
  amountRial: bigint | number;
  withUnit?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums-fa font-semibold", className)}>
      {formatToman(amountRial, { withUnit })}
    </span>
  );
}
