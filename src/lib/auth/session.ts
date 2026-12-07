import { cookies } from "next/headers";
import { hashSecretToken } from "@/lib/auth/crypto";
import { prisma } from "@/lib/db/prisma";
import { UnauthorizedError } from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import { findActiveSessionByTokenHash } from "@/server/repositories/auth.repository";
import { mapUserToAuthContext } from "@/server/services/auth.service";

export const SESSION_COOKIE_NAME = "jostino_session";

export async function setSessionCookie(
  rawToken: string,
  expiresAt: Date,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentAuth(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSecretToken(rawToken);
  const now = new Date();
  const session = await findActiveSessionByTokenHash(tokenHash, now);
  if (!session) {
    return null;
  }

  if (session.user.isBanned || !session.user.isActive) {
    return null;
  }

  // Throttle lastActiveAt updates to at most once every 5 minutes
  if (now.getTime() - session.lastActiveAt.getTime() > 5 * 60 * 1000) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { lastActiveAt: now },
      })
      .catch(() => undefined);
  }

  return mapUserToAuthContext(session.user, session.id);
}

export async function requireAuthContext(): Promise<AuthContext> {
  const auth = await getCurrentAuth();
  if (!auth) {
    throw new UnauthorizedError();
  }
  return auth;
}
