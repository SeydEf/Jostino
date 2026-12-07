import { ProductRequestStatus } from "@prisma/client";
import { DomainRuleError } from "@/lib/utils/errors";

export const ALLOWED_REQUEST_TRANSITIONS: Record<
  ProductRequestStatus,
  readonly ProductRequestStatus[]
> = {
  [ProductRequestStatus.DRAFT]: [
    ProductRequestStatus.SUBMITTED,
    ProductRequestStatus.CANCELLED,
  ],
  [ProductRequestStatus.SUBMITTED]: [
    ProductRequestStatus.UNDER_REVIEW,
    ProductRequestStatus.CANCELLED,
  ],
  [ProductRequestStatus.UNDER_REVIEW]: [
    ProductRequestStatus.NEEDS_INFORMATION,
    ProductRequestStatus.SOURCING,
    ProductRequestStatus.UNSUCCESSFUL,
    ProductRequestStatus.EXPIRED,
    ProductRequestStatus.CLOSED,
    ProductRequestStatus.CANCELLED,
  ],
  [ProductRequestStatus.NEEDS_INFORMATION]: [
    ProductRequestStatus.UNDER_REVIEW,
    ProductRequestStatus.CANCELLED,
    ProductRequestStatus.EXPIRED,
  ],
  [ProductRequestStatus.SOURCING]: [
    ProductRequestStatus.OFFERED,
    ProductRequestStatus.NEEDS_INFORMATION,
    ProductRequestStatus.UNSUCCESSFUL,
    ProductRequestStatus.EXPIRED,
    ProductRequestStatus.CLOSED,
  ],
  [ProductRequestStatus.OFFERED]: [
    ProductRequestStatus.ACCEPTED,
    ProductRequestStatus.SOURCING,
    ProductRequestStatus.EXPIRED,
    ProductRequestStatus.CANCELLED,
  ],
  [ProductRequestStatus.ACCEPTED]: [
    ProductRequestStatus.PAYMENT_PENDING,
    ProductRequestStatus.OFFERED,
    ProductRequestStatus.CANCELLED,
  ],
  [ProductRequestStatus.PAYMENT_PENDING]: [
    ProductRequestStatus.CONVERTED_TO_ORDER,
    ProductRequestStatus.OFFERED,
    ProductRequestStatus.CANCELLED,
    ProductRequestStatus.EXPIRED,
  ],
  [ProductRequestStatus.CONVERTED_TO_ORDER]: [ProductRequestStatus.CLOSED],
  [ProductRequestStatus.UNSUCCESSFUL]: [],
  [ProductRequestStatus.CANCELLED]: [],
  [ProductRequestStatus.EXPIRED]: [ProductRequestStatus.SUBMITTED],
  [ProductRequestStatus.CLOSED]: [],
};

export const CUSTOMER_CANCELLABLE_STATUSES: readonly ProductRequestStatus[] = [
  ProductRequestStatus.DRAFT,
  ProductRequestStatus.SUBMITTED,
  ProductRequestStatus.UNDER_REVIEW,
  ProductRequestStatus.NEEDS_INFORMATION,
  ProductRequestStatus.OFFERED,
  ProductRequestStatus.ACCEPTED,
  ProductRequestStatus.PAYMENT_PENDING,
];

export const ACTIVE_REQUEST_STATUSES: readonly ProductRequestStatus[] = [
  ProductRequestStatus.SUBMITTED,
  ProductRequestStatus.UNDER_REVIEW,
  ProductRequestStatus.NEEDS_INFORMATION,
  ProductRequestStatus.SOURCING,
  ProductRequestStatus.OFFERED,
  ProductRequestStatus.ACCEPTED,
  ProductRequestStatus.PAYMENT_PENDING,
];

export function canTransitionRequestStatus(
  from: ProductRequestStatus,
  to: ProductRequestStatus,
): boolean {
  return ALLOWED_REQUEST_TRANSITIONS[from].includes(to);
}

export function assertValidRequestTransition(
  from: ProductRequestStatus,
  to: ProductRequestStatus,
): void {
  if (!canTransitionRequestStatus(from, to)) {
    throw new DomainRuleError(
      `تغییر وضعیت درخواست از «${from}» به «${to}» مجاز نیست.`,
    );
  }
}
