import { RoleCode } from "@prisma/client";

export interface AuthContext {
  userId: string;
  phone: string;
  fullName: string | null;
  roles: RoleCode[];
  permissions: string[];
  sessionId: string;
}

export interface RequestOtpResult {
  expiresInSeconds: number;
  cooldownSeconds: number;
  isMockProvider: boolean;
  debugCode?: string;
}
