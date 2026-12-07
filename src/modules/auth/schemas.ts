import { z } from "zod";
import { iranianMobileSchema, otpCodeSchema } from "@/lib/validation/iran";

export const sendOtpSchema = z.object({
  phone: iranianMobileSchema,
});

export const verifyOtpSchema = z.object({
  phone: iranianMobileSchema,
  code: otpCodeSchema,
  deviceLabel: z.string().trim().max(120).optional(),
});

export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
