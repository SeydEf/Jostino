import { RoleCode } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { clearRateLimitBuckets } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db/prisma";
import {
  getUserSessions,
  requestOtp,
  revokeAllOtherUserSessions,
  revokeUserSession,
  verifyOtpAndCreateSession,
} from "@/server/services/auth.service";

const TEST_PHONE = "09128887766";
const OTHER_PHONE = "09129998877";

describe("Authentication, OTP & Session Management (Integration)", () => {
  beforeEach(async () => {
    clearRateLimitBuckets();
    await prisma.session.deleteMany({
      where: { user: { phone: { in: [TEST_PHONE, OTHER_PHONE] } } },
    });
    await prisma.otpVerification.deleteMany({
      where: { phone: { in: [TEST_PHONE, OTHER_PHONE] } },
    });
    await prisma.loginAttempt.deleteMany({
      where: { phone: { in: [TEST_PHONE, OTHER_PHONE] } },
    });
    await prisma.user.deleteMany({
      where: { phone: { in: [TEST_PHONE, OTHER_PHONE] } },
    });
  });

  it("completes OTP login, creates CUSTOMER user, enforces single-use OTP and cooldown", async () => {
    const otpRes = await requestOtp({
      phone: TEST_PHONE,
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    expect(otpRes.isMockProvider).toBe(true);
    expect(otpRes.debugCode).toMatch(/^[0-9]{6}$/);

    // Immediate resend must be blocked by cooldown
    await expect(
      requestOtp({ phone: TEST_PHONE, ipAddress: "127.0.0.1" }),
    ).rejects.toThrow();

    // Verify OTP
    const loginRes = await verifyOtpAndCreateSession({
      phone: TEST_PHONE,
      code: otpRes.debugCode!,
      ipAddress: "127.0.0.1",
      userAgent: "Mozilla/5.0 (Linux; Android 14)",
    });

    expect(loginRes.auth.phone).toBe(TEST_PHONE);
    expect(loginRes.auth.roles).toContain(RoleCode.CUSTOMER);
    expect(loginRes.rawToken.length).toBeGreaterThan(20);

    // Reusing the same OTP must fail
    await expect(
      verifyOtpAndCreateSession({
        phone: TEST_PHONE,
        code: otpRes.debugCode!,
      }),
    ).rejects.toThrow();
  });

  it("tracks failed OTP attempts, locks after 5 tries, and records LoginAttempt", async () => {
    await requestOtp({ phone: TEST_PHONE });

    for (let i = 0; i < 5; i++) {
      await expect(
        verifyOtpAndCreateSession({
          phone: TEST_PHONE,
          code: "000000",
        }),
      ).rejects.toThrow();
    }

    // 6th attempt even if right or wrong must hit max attempts lock
    await expect(
      verifyOtpAndCreateSession({
        phone: TEST_PHONE,
        code: "000000",
      }),
    ).rejects.toThrow(/تلاش/);

    const failedLogs = await prisma.loginAttempt.count({
      where: { phone: TEST_PHONE, success: false },
    });
    expect(failedLogs).toBe(6);
  });

  it("supports multi-device sessions and prevents IDOR revocation across users", async () => {
    // User 1 logs in twice
    const otp1 = await requestOtp({ phone: TEST_PHONE });
    const s1 = await verifyOtpAndCreateSession({
      phone: TEST_PHONE,
      code: otp1.debugCode!,
      deviceLabel: "گوشی اول",
    });

    // Clear OTP timestamps to allow immediate second OTP in test
    await prisma.otpVerification.deleteMany({ where: { phone: TEST_PHONE } });
    const otp2 = await requestOtp({ phone: TEST_PHONE });
    const s2 = await verifyOtpAndCreateSession({
      phone: TEST_PHONE,
      code: otp2.debugCode!,
      deviceLabel: "دسکتاپ",
    });

    // User 2 logs in
    const otpOther = await requestOtp({ phone: OTHER_PHONE });
    const otherSession = await verifyOtpAndCreateSession({
      phone: OTHER_PHONE,
      code: otpOther.debugCode!,
    });

    const user1Sessions = await getUserSessions(s1.auth.userId);
    expect(user1Sessions).toHaveLength(2);

    // User 2 cannot revoke User 1's session
    await expect(
      revokeUserSession({
        sessionId: s1.auth.sessionId,
        userId: otherSession.auth.userId,
      }),
    ).rejects.toThrow();

    // User 1 revokes all other sessions while preserving s2
    const revoked = await revokeAllOtherUserSessions(
      s2.auth.userId,
      s2.auth.sessionId,
    );
    expect(revoked).toBe(1);

    const remaining = await getUserSessions(s2.auth.userId);
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.id).toBe(s2.auth.sessionId);
  });

  it("blocks banned users from requesting OTP", async () => {
    const otp = await requestOtp({ phone: TEST_PHONE });
    const session = await verifyOtpAndCreateSession({
      phone: TEST_PHONE,
      code: otp.debugCode!,
    });

    await prisma.user.update({
      where: { id: session.auth.userId },
      data: { isBanned: true, banReason: "تخلف تستی" },
    });

    await prisma.otpVerification.deleteMany({ where: { phone: TEST_PHONE } });
    await expect(requestOtp({ phone: TEST_PHONE })).rejects.toThrow(/مسدود/);
  });

  it("seeds SUPER_ADMIN and 4 initial product categories", async () => {
    const admin = await prisma.user.findUnique({
      where: { phone: "09120000001" },
      include: { roles: { include: { role: true } } },
    });
    expect(admin?.roles.some((r) => r.role.code === RoleCode.SUPER_ADMIN)).toBe(
      true,
    );

    const topCategories = await prisma.category.count({
      where: { parentId: null, isActive: true },
    });
    expect(topCategories).toBe(4);
  });
});
