import { ProductRequestStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  assertValidRequestTransition,
  canTransitionRequestStatus,
} from "@/modules/requests/state-machine";

describe("ProductRequest state machine", () => {
  it("allows valid lifecycle transitions", () => {
    expect(
      canTransitionRequestStatus(
        ProductRequestStatus.DRAFT,
        ProductRequestStatus.SUBMITTED,
      ),
    ).toBe(true);
    expect(
      canTransitionRequestStatus(
        ProductRequestStatus.SUBMITTED,
        ProductRequestStatus.UNDER_REVIEW,
      ),
    ).toBe(true);
    expect(
      canTransitionRequestStatus(
        ProductRequestStatus.SOURCING,
        ProductRequestStatus.OFFERED,
      ),
    ).toBe(true);
    expect(
      canTransitionRequestStatus(
        ProductRequestStatus.PAYMENT_PENDING,
        ProductRequestStatus.CONVERTED_TO_ORDER,
      ),
    ).toBe(true);
  });

  it("rejects invalid transitions with DomainRuleError", () => {
    expect(
      canTransitionRequestStatus(
        ProductRequestStatus.DRAFT,
        ProductRequestStatus.CONVERTED_TO_ORDER,
      ),
    ).toBe(false);
    expect(() =>
      assertValidRequestTransition(
        ProductRequestStatus.CANCELLED,
        ProductRequestStatus.SOURCING,
      ),
    ).toThrow();
  });
});
