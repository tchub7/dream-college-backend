import { z } from 'zod';
import { CONSENT_REQUIRED_MESSAGE } from '../../constants/legal.js';

export const consentPayloadSchema = z.object({
  termsAccepted: z.literal(true, {
    error: CONSENT_REQUIRED_MESSAGE,
  }),
  privacyPolicyAccepted: z.literal(true, {
    error: CONSENT_REQUIRED_MESSAGE,
  }),
  termsVersion: z.string().min(1).max(32),
  privacyPolicyVersion: z.string().min(1).max(32),
});

export const e164MobileSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{7,14}$/,
    'Enter a valid mobile number in E.164 format (for example, +919876543210).',
  );

export const updateMobileBodySchema = z.object({
  mobile: e164MobileSchema,
});

export type ConsentPayloadInput = z.infer<typeof consentPayloadSchema>;
export type UpdateMobileBodyInput = z.infer<typeof updateMobileBodySchema>;
