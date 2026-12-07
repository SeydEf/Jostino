import { RoleCode } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { AuthContext } from "@/modules/auth/types";
import {
  hasPermission,
  hasRole,
  isStaff,
  requireOwnerOrPermission,
  requirePermission,
} from "@/server/policies/rbac";

const customerAuth: AuthContext = {
  userId: "user_1",
  phone: "09121111111",
  fullName: "مشتری تست",
  roles: [RoleCode.CUSTOMER],
  permissions: ["requests.create", "requests.read.own"],
  sessionId: "sess_1",
};

const operatorAuth: AuthContext = {
  userId: "op_1",
  phone: "09122222222",
  fullName: "کارشناس تست",
  roles: [RoleCode.OPERATOR],
  permissions: ["requests.read.all", "offers.manage"],
  sessionId: "sess_2",
};

const superAdminAuth: AuthContext = {
  userId: "sa_1",
  phone: "09120000001",
  fullName: "مدیر کل",
  roles: [RoleCode.SUPER_ADMIN],
  permissions: [],
  sessionId: "sess_3",
};

describe("RBAC & IDOR policies", () => {
  it("distinguishes customer vs staff roles", () => {
    expect(isStaff(customerAuth)).toBe(false);
    expect(isStaff(operatorAuth)).toBe(true);
    expect(hasRole(operatorAuth, RoleCode.OPERATOR, RoleCode.ADMIN)).toBe(true);
  });

  it("enforces permissions and SUPER_ADMIN wildcard", () => {
    expect(hasPermission(customerAuth, "offers.manage")).toBe(false);
    expect(() => requirePermission(customerAuth, "offers.manage")).toThrow();
    expect(hasPermission(superAdminAuth, "anything.at.all")).toBe(true);
  });

  it("prevents IDOR for non-owner customers while allowing authorized staff", () => {
    expect(
      requireOwnerOrPermission(customerAuth, "user_1", "requests.read.all")
        .userId,
    ).toBe("user_1");
    expect(() =>
      requireOwnerOrPermission(customerAuth, "user_2", "requests.read.all"),
    ).toThrow();
    expect(
      requireOwnerOrPermission(operatorAuth, "user_2", "requests.read.all")
        .userId,
    ).toBe("op_1");
  });
});
