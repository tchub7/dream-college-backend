import { APIError } from 'better-auth/api';
import { env } from '../config/env.js';

export type EmailOtpPurpose =
  | 'sign-in'
  | 'email-verification'
  | 'forget-password'
  | 'change-email';

const DEFAULT_EMAIL_API_URL = 'https://api.resend.com/emails';

export function isEmailOtpProviderConfigured(): boolean {
  return Boolean(env.EMAIL_PROVIDER_API_KEY && env.EMAIL_FROM_ADDRESS);
}

function subjectForPurpose(purpose: EmailOtpPurpose): string {
  switch (purpose) {
    case 'sign-in':
      return 'Your DREAM COLLEGE sign-in code';
    case 'email-verification':
      return 'Verify your DREAM COLLEGE email address';
    case 'forget-password':
      return 'Reset your DREAM COLLEGE password';
    case 'change-email':
      return 'Confirm your new DREAM COLLEGE email address';
  }
}

export async function sendEmailOtpMessage(input: {
  email: string;
  otp: string;
  type: EmailOtpPurpose;
}): Promise<void> {
  if (!env.EMAIL_PROVIDER_API_KEY || !env.EMAIL_FROM_ADDRESS) {
    throw new APIError('SERVICE_UNAVAILABLE', {
      message:
        'Email OTP provider is not configured on the backend. Configure EMAIL_PROVIDER_API_KEY and EMAIL_FROM.',
    });
  }

  const endpoint = env.EMAIL_FROM_ADDRESS ?? DEFAULT_EMAIL_API_URL;
  const subject = subjectForPurpose(input.type);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMAIL_PROVIDER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM_ADDRESS,
      to: [input.email],
      subject,
      text: `Your DREAM COLLEGE verification code is ${input.otp}. It expires in 5 minutes. Do not share this code with anyone.`,
      html: [
        '<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0f172a;">',
        '<p style="font-size:12px;font-weight:700;letter-spacing:0.14em;color:#8B252B;text-transform:uppercase;margin:0 0 8px;">DREAM COLLEGE</p>',
        `<h1 style="font-size:20px;margin:0 0 12px;">${subject}</h1>`,
        '<p style="font-size:14px;line-height:1.6;margin:0 0 20px;color:#334155;">Use the 6-digit verification code below. This code expires in 5 minutes.</p>',
        `<div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.3em;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px;text-align:center;color:#0284C7;">${input.otp}</div>`,
        '<p style="font-size:12px;color:#64748b;margin:20px 0 0;">If you did not request this code, you can safely ignore this email.</p>',
        '</div>',
      ].join(''),
    }),
  });

  if (!response.ok) {
    throw new APIError('INTERNAL_SERVER_ERROR', {
      message: 'Failed to deliver verification code via email provider.',
    });
  }
}
