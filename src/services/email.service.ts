import { env } from '../config/env.js';

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: SendEmailInput): Promise<void> {
  if (!env.EMAIL_PROVIDER_API_KEY) {
    if (env.NODE_ENV === 'development') {
      console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${html}`);
      return;
    }
    throw new Error('EMAIL_PROVIDER_API_KEY is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMAIL_PROVIDER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM_ADDRESS ?? 'Dream College <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Email delivery failed (${response.status}): ${errorText}`);
  }
}