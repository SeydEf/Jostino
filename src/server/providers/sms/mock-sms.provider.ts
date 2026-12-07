import { randomUUID } from "crypto";
import type { SmsProvider, SmsSendResult } from "./types";

const lastMockOtps = new Map<string, { code: string; sentAt: Date }>();

/**
 * Explicit Development/Test Mock SMS Provider.
 * Never used in production when SMS_PROVIDER points to a real gateway.
 */
export class MockSmsProvider implements SmsProvider {
  public readonly name = "mock-sms";
  public readonly isMock = true;

  async sendOtp(phone: string, code: string): Promise<SmsSendResult> {
    lastMockOtps.set(phone, { code, sentAt: new Date() });

    if (process.env.NODE_ENV !== "test") {
      console.info(
        `[MOCK SMS PROVIDER] OTP for ${phone}: ${code} (Development/Mock Mode)`,
      );
    }

    return {
      provider: this.name,
      isMock: true,
      messageId: `mock_${randomUUID()}`,
      debugCode:
        process.env.NODE_ENV === "production" ? undefined : code,
    };
  }

  async sendNotification(phone: string, message: string): Promise<SmsSendResult> {
    if (process.env.NODE_ENV !== "test") {
      console.info(`[MOCK SMS PROVIDER] Notification to ${phone}: ${message}`);
    }

    return {
      provider: this.name,
      isMock: true,
      messageId: `mock_${randomUUID()}`,
    };
  }
}

export function getLastMockOtp(phone: string): string | undefined {
  return lastMockOtps.get(phone)?.code;
}
