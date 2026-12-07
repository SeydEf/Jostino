import { MockSmsProvider } from "./mock-sms.provider";
import type { SmsProvider } from "./types";

let cachedProvider: SmsProvider | null = null;

export function getSmsProvider(): SmsProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const configured = (process.env.SMS_PROVIDER ?? "mock").toLowerCase();
  if (configured === "mock") {
    cachedProvider = new MockSmsProvider();
    return cachedProvider;
  }

  // Real Iranian SMS gateway adapters (e.g. Kavenegar / Ghasedak) plug in here
  throw new Error(`SMS provider "${configured}" is not yet configured with credentials.`);
}
