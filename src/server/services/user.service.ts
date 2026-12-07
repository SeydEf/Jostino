import { RoleCode } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { iranianNationalCodeSchema } from "@/lib/validation/iran";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import { hasRole, requirePermission } from "@/server/policies/rbac";
import { recordAuditLog } from "@/server/services/audit.service";

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "نام باید حداقل ۲ کاراکتر باشد.")
    .max(120)
    .optional()
    .nullable(),
  email: z
    .string()
    .trim()
    .email("فرمت ایمیل معتبر نیست.")
    .max(160)
    .optional()
    .or(z.literal(""))
    .nullable(),
  nationalCode: z
    .union([iranianNationalCodeSchema, z.literal(""), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === undefined ? null : v)),
});

export async function getUserProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      phone: true,
      fullName: true,
      email: true,
      nationalCode: true,
      createdAt: true,
    },
  });
}

export async function updateUserProfile(auth: AuthContext, rawInput: unknown) {
  const input = updateProfileSchema.parse(rawInput);

  const updated = await prisma.user.update({
    where: { id: auth.userId },
    data: {
      fullName: input.fullName ?? null,
      email: input.email ? input.email : null,
      nationalCode: input.nationalCode ?? null,
    },
    select: {
      id: true,
      phone: true,
      fullName: true,
      email: true,
      nationalCode: true,
    },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "user.profile_updated",
    entityType: "User",
    entityId: auth.userId,
    afterJson: {
      fullName: updated.fullName,
      hasEmail: Boolean(updated.email),
    },
  });

  return updated;
}

export async function listUsersForAdmin(auth: AuthContext, search?: string) {
  requirePermission(auth, "users.read");

  const q = search?.trim();
  return prisma.user.findMany({
    where: q
      ? {
          OR: [
            { phone: { contains: q } },
            { fullName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      roles: { include: { role: { select: { code: true, nameFa: true } } } },
      _count: {
        select: { requests: true, orders: true },
      },
    },
  });
}

export async function getUserDetailForAdmin(auth: AuthContext, userId: string) {
  requirePermission(auth, "users.read");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: true } },
      requests: {
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          requestCode: true,
          title: true,
          status: true,
          createdAt: true,
        },
      },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmountRial: true,
          createdAt: true,
        },
      },
      loginAttempts: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!user) {
    throw new NotFoundError("کاربر یافت نشد.");
  }
  return user;
}

const banUserSchema = z.object({
  isBanned: z.boolean(),
  banReason: z.string().trim().max(500).optional().nullable(),
});

export async function toggleUserBan(
  auth: AuthContext,
  targetUserId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "users.manage");
  const input = banUserSchema.parse(rawInput);

  if (targetUserId === auth.userId) {
    throw new ValidationError("امکان مسدودسازی حساب خودتان وجود ندارد.");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: { roles: { include: { role: true } } },
  });
  if (!target) {
    throw new NotFoundError("کاربر یافت نشد.");
  }

  const targetIsSuperAdmin = target.roles.some(
    (r) => r.role.code === RoleCode.SUPER_ADMIN,
  );
  if (targetIsSuperAdmin && !hasRole(auth, RoleCode.SUPER_ADMIN)) {
    throw new ForbiddenError("فقط مدیر کل می‌تواند مدیر کل دیگری را مدیریت کند.");
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: targetUserId },
      data: {
        isBanned: input.isBanned,
        banReason: input.isBanned ? (input.banReason ?? "توسط مدیر مسدود شد") : null,
        bannedAt: input.isBanned ? now : null,
      },
    });

    if (input.isBanned) {
      await tx.session.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: input.isBanned ? "user.banned" : "user.unbanned",
        entityType: "User",
        entityId: targetUserId,
        afterJson: { isBanned: input.isBanned, banReason: input.banReason ?? null },
      },
      tx,
    );

    return user;
  });

  return updated;
}

const updateRolesSchema = z.object({
  roleCodes: z.array(z.nativeEnum(RoleCode)).min(1, "حداقل یک نقش الزامی است."),
});

export async function updateUserRoles(
  auth: AuthContext,
  targetUserId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "roles.manage");
  const input = updateRolesSchema.parse(rawInput);

  if (
    input.roleCodes.includes(RoleCode.SUPER_ADMIN) &&
    !hasRole(auth, RoleCode.SUPER_ADMIN)
  ) {
    throw new ForbiddenError("فقط مدیر کل می‌تواند نقش SUPER_ADMIN اعطا کند.");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: { roles: { include: { role: true } } },
  });
  if (!target) {
    throw new NotFoundError("کاربر یافت نشد.");
  }

  const roles = await prisma.role.findMany({
    where: { code: { in: input.roleCodes } },
  });
  if (roles.length !== new Set(input.roleCodes).size) {
    throw new ValidationError("برخی از نقش‌های انتخاب‌شده یافت نشدند.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({
      where: { userId: targetUserId },
    });

    await tx.userRole.createMany({
      data: roles.map((r) => ({
        userId: targetUserId,
        roleId: r.id,
        assignedById: auth.userId,
      })),
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "user.roles_updated",
        entityType: "User",
        entityId: targetUserId,
        beforeJson: {
          roles: target.roles.map((r) => r.role.code),
        },
        afterJson: {
          roles: input.roleCodes,
        },
      },
      tx,
    );
  });

  return roles;
}
