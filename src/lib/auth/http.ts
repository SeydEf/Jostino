import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, ForbiddenError, RateLimitError } from "@/lib/utils/errors";

export function getRequestMetadata(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const forwarded = request.headers.get("x-forwarded-for");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null;
  const userAgent = request.headers.get("user-agent");
  return { ipAddress, userAgent };
}

/**
 * Verifies same-origin for cookie-authenticated state-changing Route Handlers.
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin) {
    // Allow non-browser API clients only when no Origin is sent? In browsers Origin is always sent for POST/PUT/DELETE.
    // Checking Referer as fallback when Origin is absent in some older contexts.
    const referer = request.headers.get("referer");
    if (!referer) {
      return;
    }
    try {
      const refUrl = new URL(referer);
      if (host && refUrl.host !== host) {
        throw new ForbiddenError("درخواست نامعتبر است (عدم تطابق مبدأ).");
      }
      return;
    } catch {
      throw new ForbiddenError("درخواست نامعتبر است.");
    }
  }

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host !== host) {
      throw new ForbiddenError("درخواست نامعتبر است (عدم تطابق مبدأ).");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    throw new ForbiddenError("درخواست نامعتبر است.");
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "اطلاعات ارسالی معتبر نیست.",
        code: "VALIDATION_ERROR",
        issues: error.issues,
      },
      { status: 400 },
    );
  }

  if (error instanceof RateLimitError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        retryAfterSeconds: error.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(error.retryAfterSeconds) },
      },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        details: error.details,
      },
      { status: error.statusCode },
    );
  }

  console.error("Unhandled API Error:", error);
  return NextResponse.json(
    {
      error: "خطای غیرمنتظره‌ای در سرور رخ داد. لطفاً دوباره تلاش کنید.",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 },
  );
}
