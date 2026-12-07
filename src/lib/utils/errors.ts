export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 400,
    code = "BAD_REQUEST",
    details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = "اطلاعات واردشده معتبر نیست.", details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "برای ادامه باید وارد حساب کاربری خود شوید.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "شما دسترسی لازم برای انجام این عملیات را ندارید.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "مورد درخواستی یافت نشد.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "تداخل در وضعیت عملیات رخ داده است.") {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds: number,
    message = "تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً کمی صبر کنید.",
  ) {
    super(message, 429, "RATE_LIMIT_EXCEEDED", { retryAfterSeconds });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class DomainRuleError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 422, "DOMAIN_RULE_VIOLATION", details);
  }
}
