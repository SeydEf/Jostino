import { OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  generateNumericOtp,
  generateSessionToken,
  hashSecretToken,
  verifyHashedToken,
} from "@/lib/auth/crypto";
import { enforceRateLimit } from "@/lib/auth/rate-limit";
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext, RequestOtpResult } from "@/modules/auth/types";
import {
  createCustomerUserWithRole,
  findLatestActiveOtpForPhone,
  findLatestOtpForPhone,
  findUserByPhoneWithRoles,
  listUserActiveSessions,
  type UserWithRoles,
} from "@/server/repositories/auth.repository";
import { getSmsProvider } from "@/server/providers/sms";
import { recordAuditLog } from "@/server/services/audit.service";

const OTP_TTL_SECONDS = 120;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const DEFAULT_SESSION_TTL_DAYS = 30;

function getSessionTtlDays(): number {
  const parsed = Number(process.env.SESSION_TTL_DAYS ?? DEFAULT_SESSION_TTL_DAYS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_SESSION_TTL_DAYS;
}

export function mapUserToAuthContext(
  user: UserWithRoles,
  sessionId: string,
): AuthContext {
  const roles = user.roles.map((ur) => ur.role.code);
  const permSet = new Set<string>();
  for (const ur of user.roles) {
    for (const rp of ur.role.permissions) {
      permSet.add(rp.permission.code);
    }
  }
  return {
    userId: user.id,
    phone: user.phone,
    fullName: user.fullName,
    roles,
    permissions: Array.from(permSet),
    sessionId,
  };
}

export async function requestOtp(params: {
  phone: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<RequestOtpResult> {
  const { phone, ipAddress = null, userAgent = null } = params;

  enforceRateLimit({
    key: `otp:send:phone:${phone}`,
    limit: 5,
    windowSeconds: 600,
  });
  if (ipAddress) {
    enforceRateLimit({
      key: `otp:send:ip:${ipAddress}`,
      limit: 15,
      windowSeconds: 600,
    });
  }

  const now = new Date();
  const existingUser = await prisma.user.findUnique({
    where: { phone },
    select: { id: true, isBanned: true, isActive: true },
  });

  if (existingUser?.isBanned) {
    throw new ForbiddenError("حساب کاربری شما مسدود شده است. با پشتیبانی تماس بگیرید.");
  }
  if (existingUser && !existingUser.isActive) {
    throw new ForbiddenError("حساب کاربری شما غیرفعال است.");
  }

  const latestOtp = await findLatestOtpForPhone(phone);
  if (latestOtp && !latestOtp.verifiedAt) {
    const elapsedSeconds = Math.floor(
      (now.getTime() - latestOtp.createdAt.getTime()) / 1000,
    );
    if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
      throw new RateLimitError(
        waitSeconds,
        `لطفاً ${waitSeconds} ثانیه دیگر برای ارسال مجدد کد صبر کنید.`,
      );
    }
  }

  const code = generateNumericOtp(6);
  const codeHash = hashSecretToken(code);
  const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000);

  await prisma.otpVerification.create({
    data: {
      userId: existingUser?.id ?? null,
      phone,
      codeHash,
      purpose: OtpPurpose.LOGIN,
      maxAttempts: OTP_MAX_ATTEMPTS,
      expiresAt,
      ipAddress,
      userAgent,
    },
  });

  const smsProvider = getSmsProvider();
  const smsResult = await smsProvider.sendOtp(phone, code);

  await recordAuditLog({
    actorId: existingUser?.id ?? null,
    action: "auth.otp_requested",
    entityType: "OtpVerification",
    afterJson: { phone, provider: smsResult.provider, isMock: smsResult.isMock },
    ipAddress,
    userAgent,
  });

  return {
    expiresInSeconds: OTP_TTL_SECONDS,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    isMockProvider: smsResult.isMock,
    debugCode: smsResult.debugCode,
  };
}

export async function verifyOtpAndCreateSession(params: {
  phone: string;
  code: string;
  deviceLabel?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  rawToken: string;
  expiresAt: Date;
  auth: AuthContext;
}> {
  const {
    phone,
    code,
    deviceLabel = null,
    ipAddress = null,
    userAgent = null,
  } = params;

  enforceRateLimit({
    key: `otp:verify:phone:${phone}`,
    limit: 10,
    windowSeconds: 600,
  });
  if (ipAddress) {
    enforceRateLimit({
      key: `otp:verify:ip:${ipAddress}`,
      limit: 20,
      windowSeconds: 600,
    });
  }

  const now = new Date();
  const otp = await findLatestActiveOtpForPhone(phone, now);

  if (!otp) {
    await prisma.loginAttempt.create({
      data: {
        phone,
        success: false,
        failureReason: "OTP_NOT_FOUND_OR_EXPIRED",
        ipAddress,
        userAgent,
      },
    });
    throw new ValidationError("کد تأیید نامعتبر است یا منقضی شده است.");
  }

  if (otp.attempts >= otp.maxAttempts) {
    await prisma.loginAttempt.create({
      data: {
        phone,
        userId: otp.userId,
        success: false,
        failureReason: "OTP_MAX_ATTEMPTS_EXCEEDED",
        ipAddress,
        userAgent,
      },
    });
    throw new RateLimitError(
      OTP_RESEND_COOLDOWN_SECONDS,
      "تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.",
    );
  }

  const isCodeValid = verifyHashedToken(code, otp.codeHash);
  if (!isCodeValid) {
    const nextAttempts = otp.attempts + 1;
    await prisma.$transaction([
      prisma.otpVerification.update({
        where: { id: otp.id },
        data: { attempts: nextAttempts },
      }),
      prisma.loginAttempt.create({
        data: {
          phone,
          userId: otp.userId,
          success: false,
          failureReason: "INVALID_OTP_CODE",
          ipAddress,
          userAgent,
        },
      }),
    ]);
    const remaining = Math.max(0, otp.maxAttempts - nextAttempts);
    throw new ValidationError(
      remaining > 0
        ? `کد تأیید نادرست است. ${remaining} تلاش باقی مانده است.`
        : "کد تأیید نادرست است. لطفاً کد جدید درخواست کنید.",
    );
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSecretToken(rawToken);
  const expiresAt = new Date(
    now.getTime() + getSessionTtlDays() * 24 * 60 * 60 * 1000,
  );

  const result = await prisma.$transaction(async (tx) => {
    // Atomic claim of the OTP record to prevent double consumption
    const claimed = await tx.otpVerification.updateMany({
      where: {
        id: otp.id,
        verifiedAt: null,
        expiresAt: { gt: now },
      },
      data: { verifiedAt: now },
    });

    if (claimed.count !== 1) {
      throw new ValidationError("کد تأیید قبلاً استفاده شده یا منقضی شده است.");
    }

    let user = await findUserByPhoneWithRoles(phone, tx);
    let isNewUser = false;

    if (!user) {
      user = await createCustomerUserWithRole(phone, tx);
      isNewUser = true;
    }

    if (user.isBanned) {
      await tx.loginAttempt.create({
        data: {
          phone,
          userId: user.id,
          success: false,
          failureReason: "USER_BANNED",
          ipAddress,
          userAgent,
        },
      });
      throw new ForbiddenError("حساب کاربری شما مسدود شده است.");
    }

    if (!user.isActive) {
      await tx.loginAttempt.create({
        data: {
          phone,
          userId: user.id,
          success: false,
          failureReason: "USER_INACTIVE",
          ipAddress,
          userAgent,
        },
      });
      throw new ForbiddenError("حساب کاربری شما غیرفعال است.");
    }

    await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });

    const session = await tx.session.create({
      data: {
        userId: user.id,
        tokenHash,
        deviceLabel: deviceLabel ?? deriveDeviceLabel(userAgent),
        userAgent,
        ipAddress,
        expiresAt,
      },
    });

    await tx.loginAttempt.create({
      data: {
        phone,
        userId: user.id,
        success: true,
        ipAddress,
        userAgent,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: isNewUser ? "auth.register_and_login" : "auth.login",
        entityType: "Session",
        entityId: session.id,
        afterJson: { phone, isNewUser },
        ipAddress,
        userAgent,
      },
      tx,
    );

    return {
      session,
      auth: mapUserToAuthContext(user, session.id),
    };
  });

  return {
    rawToken,
    expiresAt,
    auth: result.auth,
  };
}

function deriveDeviceLabel(userAgent: string | null): string {
  if (!userAgent) return "مرورگر ناشناس";
  if (/Android/i.test(userAgent)) return "موبایل اندروید";
  if (/iPhone|iPad/i.test(userAgent)) return "آیفون / آیپد";
  if (/Windows|Macintosh|Linux/i.test(userAgent)) return "مرورگر دسکتاپ";
  return "دستگاه وب";
}

export async function getUserSessions(userId: string) {
  return listUserActiveSessions(userId);
}

export async function revokeUserSession(params: {
  sessionId: string;
  userId: string;
  actorId?: string;
}): Promise<void> {
  const { sessionId, userId, actorId = userId } = params;
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!session || session.userId !== userId) {
    throw new NotFoundError("نشست موردنظر یافت نشد.");
  }

  if (!session.revokedAt) {
    await prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      actorId,
      action: "auth.session_revoked",
      entityType: "Session",
      entityId: sessionId,
    });
  }
}

export async function revokeAllOtherUserSessions(
  userId: string,
  currentSessionId: string,
): Promise<number> {
  const result = await prisma.session.updateMany({
    where: {
      userId,
      id: { not: currentSessionId },
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: userId,
    action: "auth.other_sessions_revoked",
    entityType: "User",
    entityId: userId,
    afterJson: { revokedCount: result.count },
  });

  return result.count;
}
