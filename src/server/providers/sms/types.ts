export interface SmsSendResult {
  provider: string;
  isMock: boolean;
  messageId: string;
  debugCode?: string;
}

export interface SmsProvider {
  readonly name: string;
  readonly isMock: boolean;
  sendOtp(phone: string, code: string): Promise<SmsSendResult>;
  sendNotification(phone: string, message: string): Promise<SmsSendResult>;
}
