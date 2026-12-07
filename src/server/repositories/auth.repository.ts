import { OtpPurpose, Prisma, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const userWithRolesInclude = {
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export type UserWithRoles = Prisma.UserGetPayload<{
  include: typeof userWithRolesInclude;
}>;

export async function findUserByPhoneWithRoles(
  phone: string,
  tx: Prisma.TransactionClient = prisma,
): Promise<UserWithRoles | null> {
  return tx.user.findUnique({
    where: { phone },
    include: userWithRolesInclude,
  });
}

export async function createCustomerUserWithRole(
  phone: string,
  tx: Prisma.TransactionClient = prisma,
): Promise<UserWithRoles> {
  const customerRole = await tx.role.findUnique({
    where: { code: RoleCode.CUSTOMER },
  });
  if (!customerRole) {
    throw new Error("CUSTOMER role is missing from database. Run seed first.");
  }

  return tx.user.create({
    data: {
      phone,
      isActive: true,
      roles: {
        create: {
          roleId: customerRole.id,
        },
      },
    },
    include: userWithRolesInclude,
  });
}

export async function findLatestOtpForPhone(phone: string) {
  return prisma.otpVerification.findFirst({
    where: { phone, purpose: OtpPurpose.LOGIN },
    orderBy: { createdAt: "desc" },
  });
}

export async function findLatestActiveOtpForPhone(phone: string, now: Date) {
  return prisma.otpVerification.findFirst({
    where: {
      phone,
      purpose: OtpPurpose.LOGIN,
      verifiedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function findActiveSessionByTokenHash(
  tokenHash: string,
  now: Date = new Date(),
) {
  return prisma.session.findFirst({
    where: {
      tokenHash,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    include: {
      user: {
        include: userWithRolesInclude,
      },
    },
  });
}

export async function listUserActiveSessions(
  userId: string,
  now: Date = new Date(),
) {
  return prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      deviceLabel: true,
      userAgent: true,
      ipAddress: true,
      lastActiveAt: true,
      expiresAt: true,
      createdAt: true,
    },
  });
}
