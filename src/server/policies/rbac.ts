import { RoleCode } from "@prisma/client";
import type { AuthContext } from "@/modules/auth/types";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";

export const STAFF_ROLES: readonly RoleCode[] = [
  RoleCode.OPERATOR,
  RoleCode.SUPPORT,
  RoleCode.ADMIN,
  RoleCode.SUPER_ADMIN,
];

export function requireAuth(auth: AuthContext | null): AuthContext {
  if (!auth) {
    throw new UnauthorizedError();
  }
  return auth;
}

export function hasRole(auth: AuthContext | null, ...roles: RoleCode[]): boolean {
  if (!auth) return false;
  return roles.some((role) => auth.roles.includes(role));
}

export function isStaff(auth: AuthContext | null): boolean {
  return hasRole(auth, ...STAFF_ROLES);
}

export function hasPermission(
  auth: AuthContext | null,
  permission: string,
): boolean {
  if (!auth) return false;
  if (auth.roles.includes(RoleCode.SUPER_ADMIN)) {
    return true;
  }
  return auth.permissions.includes(permission);
}

export function requireRole(
  auth: AuthContext | null,
  ...roles: RoleCode[]
): AuthContext {
  const ctx = requireAuth(auth);
  if (!hasRole(ctx, ...roles)) {
    throw new ForbiddenError();
  }
  return ctx;
}

export function requireStaff(auth: AuthContext | null): AuthContext {
  return requireRole(auth, ...STAFF_ROLES);
}

export function requirePermission(
  auth: AuthContext | null,
  permission: string,
): AuthContext {
  const ctx = requireAuth(auth);
  if (!hasPermission(ctx, permission)) {
    throw new ForbiddenError();
  }
  return ctx;
}

/**
 * Prevents IDOR by allowing access only to the resource owner
 * or a staff member who holds the elevated permission.
 */
export function requireOwnerOrPermission(
  auth: AuthContext | null,
  ownerId: string,
  elevatedPermission: string,
): AuthContext {
  const ctx = requireAuth(auth);
  if (ctx.userId === ownerId) {
    return ctx;
  }
  if (hasPermission(ctx, elevatedPermission)) {
    return ctx;
  }
  throw new ForbiddenError();
}
