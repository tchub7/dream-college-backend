import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../config/database.js';
import { env } from '../config/env.js';
import {
  CONSENT_COOKIE_MAX_AGE_SECONDS,
  CONSENT_COOKIE_NAME,
  CURRENT_PRIVACY_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
} from '../constants/legal.js';
import { userConsents } from '../db/schema/auth/auth.schema.js';

export interface ConsentTokenPayload {
  termsAccepted: true;
  privacyPolicyAccepted: true;
  termsVersion: string;
  privacyPolicyVersion: string;
  acceptedAt: string;
  exp: number;
}

function hmacSign(value: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET)
    .update(value)
    .digest('base64url');
}

export function createConsentToken(
  termsVersion: string,
  privacyPolicyVersion: string,
): { token: string; payload: ConsentTokenPayload } {
  const nowMs = Date.now();
  const payload: ConsentTokenPayload = {
    termsAccepted: true,
    privacyPolicyAccepted: true,
    termsVersion,
    privacyPolicyVersion,
    acceptedAt: new Date(nowMs).toISOString(),
    exp: nowMs + CONSENT_COOKIE_MAX_AGE_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = hmacSign(encoded);
  return { token: `${encoded}.${signature}`, payload };
}

export function verifyConsentToken(
  rawToken: string | undefined | null,
): ConsentTokenPayload | null {
  if (!rawToken) return null;
  const dotIndex = rawToken.indexOf('.');
  if (dotIndex <= 0 || dotIndex === rawToken.length - 1) return null;

  const encoded = rawToken.slice(0, dotIndex);
  const signature = rawToken.slice(dotIndex + 1);
  const expected = hmacSign(encoded);

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<ConsentTokenPayload>;

    if (
      parsed.termsAccepted !== true ||
      parsed.privacyPolicyAccepted !== true ||
      parsed.termsVersion !== CURRENT_TERMS_VERSION ||
      parsed.privacyPolicyVersion !== CURRENT_PRIVACY_POLICY_VERSION ||
      typeof parsed.acceptedAt !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    return parsed as ConsentTokenPayload;
  } catch {
    return null;
  }
}

export function parseCookieValue(
  cookieHeader: string | null | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function readVerifiedConsentFromHeaders(
  headers: Headers | { cookie?: string | undefined } | null | undefined,
): ConsentTokenPayload | null {
  if (!headers) return null;
  const cookieHeader =
    headers instanceof Headers ? headers.get('cookie') : headers.cookie;
  const token = parseCookieValue(cookieHeader, CONSENT_COOKIE_NAME);
  return verifyConsentToken(token);
}

export async function getLatestUserConsent(userId: string) {
  const [record] = await db
    .select({
      id: userConsents.id,
      termsAccepted: userConsents.termsAccepted,
      privacyPolicyAccepted: userConsents.privacyPolicyAccepted,
      acceptedAt: userConsents.acceptedAt,
      termsVersion: userConsents.termsVersion,
      privacyPolicyVersion: userConsents.privacyPolicyVersion,
      source: userConsents.source,
    })
    .from(userConsents)
    .where(eq(userConsents.userId, userId))
    .orderBy(desc(userConsents.acceptedAt))
    .limit(1);

  return record ?? null;
}

export async function hasCurrentUserConsent(userId: string): Promise<boolean> {
  const [record] = await db
    .select({ id: userConsents.id })
    .from(userConsents)
    .where(
      and(
        eq(userConsents.userId, userId),
        eq(userConsents.termsAccepted, true),
        eq(userConsents.privacyPolicyAccepted, true),
        eq(userConsents.termsVersion, CURRENT_TERMS_VERSION),
        eq(userConsents.privacyPolicyVersion, CURRENT_PRIVACY_POLICY_VERSION),
      ),
    )
    .limit(1);

  return Boolean(record);
}

export async function persistUserConsent(input: {
  userId: string;
  termsVersion: string;
  privacyPolicyVersion: string;
  acceptedAt?: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  source?: string;
}): Promise<void> {
  await db
    .insert(userConsents)
    .values({
      userId: input.userId,
      termsAccepted: true,
      privacyPolicyAccepted: true,
      termsVersion: input.termsVersion,
      privacyPolicyVersion: input.privacyPolicyVersion,
      acceptedAt: input.acceptedAt ?? new Date(),
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      source: input.source ?? 'web',
    })
    .onConflictDoNothing({
      target: [
        userConsents.userId,
        userConsents.termsVersion,
        userConsents.privacyPolicyVersion,
      ],
    });
}
