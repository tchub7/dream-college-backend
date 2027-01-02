import * as schema from './../db/schema/users/users.schema.js';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { emailOTP } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';

import { db } from './database.js';
import { env } from './env.js';
import { CONSENT_REQUIRED_MESSAGE } from '../constants/legal.js';
import {
  account,
  session,
  verification,
} from '../db/schema/auth/auth.schema.js';
import { sendEmailOtpMessage } from '../utils/emailDelivery.js';
import {
  hasCurrentUserConsent,
  persistUserConsent,
  readVerifiedConsentFromHeaders,
} from '../utils/legalConsent.js';
import { sendEmail } from '../services/email.service.js';

const normalizedAppUrl = env.APP_URL.replace(/\/+$/, '');
const normalizedCorsOrigin = env.CORS_ORIGIN.replace(/\/+$/, '');
const normalizedBetterAuthUrl = env.BETTER_AUTH_URL.replace(/\/+$/, '');
const isProduction = env.NODE_ENV === 'production';

const socialProviders = {
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
    }
    : {}),

  ...(env.FACEBOOK_CLIENT_ID && env.FACEBOOK_CLIENT_SECRET
    ? {
      facebook: {
        clientId: env.FACEBOOK_CLIENT_ID,
        clientSecret: env.FACEBOOK_CLIENT_SECRET,
      },
    }
    : {}),
};

export const auth = betterAuth({
  appName: 'Dream College',

  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      ...schema,
      user: schema.usersTable,
      session,
      account,
      verification,
    },
  }),

  advanced: {
    database: {
      generateId: false,
    },
    ipAddress: {
      ipAddressHeaders: ['x-forwarded-for'],
    },
    defaultCookieAttributes: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
    },
  },

  secret: env.BETTER_AUTH_SECRET,
  baseURL: normalizedBetterAuthUrl,

  trustedOrigins: [
    normalizedAppUrl,
    ...(normalizedCorsOrigin !== normalizedAppUrl
      ? [normalizedCorsOrigin]
      : []),
    ...(env.NODE_ENV === 'development'
      ? ['http://localhost:3000', 'http://localhost:4000']
      : []),
  ],

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },

  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 3,
      storeOTP: 'hashed',
      sendVerificationOnSignUp: false,
      disableSignUp: false,

      sendVerificationOTP: async ({ email, otp, type }) => {
        const subjectMap: Record<typeof type, string> = {
          'sign-in': 'Your Dream College Sign-In OTP',
          'email-verification': 'Verify your Dream College Email',
          'forget-password': 'Your Password Reset OTP',
          'change-email': 'Confirm your New Dream College Email',
        };
        await sendEmail({
          to: email,
          subject: subjectMap[type],
          html: `<p>Your verification code is <strong>${otp}</strong>. Valid for 5 minutes.</p>`,
        });
      },
    }),
  ],

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google', 'facebook'],
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          const path = ctx?.path ?? '';
          const isEndUserRegistration =
            path.startsWith('/sign-up/') ||
            path.startsWith('/callback/') ||
            path.startsWith('/sign-in/email-otp');

          if (isEndUserRegistration) {
            const consent = readVerifiedConsentFromHeaders(ctx?.headers);
            if (!consent) {
              throw new APIError('BAD_REQUEST', {
                message: CONSENT_REQUIRED_MESSAGE,
              });
            }
          }

          return {
            data: {
              ...user,
              mobileVerified: false,
            },
          };
        },
        after: async (user, ctx) => {
          const consent = readVerifiedConsentFromHeaders(ctx?.headers);
          if (!consent) return;

          const forwardedFor = ctx?.headers?.get('x-forwarded-for');
          const ipAddress = forwardedFor?.split(',')[0]?.trim() || null;
          await persistUserConsent({
            userId: user.id,
            termsVersion: consent.termsVersion,
            privacyPolicyVersion: consent.privacyPolicyVersion,
            acceptedAt: new Date(consent.acceptedAt),
            ipAddress,
            userAgent: ctx?.headers?.get('user-agent') ?? null,
            source: ctx?.path?.startsWith('/callback/') ? 'oauth' : 'web',
          });
        },
      },
    },
    session: {
      create: {
        before: async (sessionRecord, ctx) => {
          const path = ctx?.path ?? '';
          const shouldCheckConsent =
            path === '/sign-in/email' || path === '/sign-in/email-otp';
          if (!shouldCheckConsent) return;

          const [dbUser] = await db
            .select({ role: schema.usersTable.role })
            .from(schema.usersTable)
            .where(eq(schema.usersTable.id, sessionRecord.userId))
            .limit(1);

          if (!dbUser || dbUser.role !== 'USER') return;

          const consent = readVerifiedConsentFromHeaders(ctx?.headers);
          if (consent) return;

          const alreadyAccepted = await hasCurrentUserConsent(
            sessionRecord.userId,
          );
          if (!alreadyAccepted) {
            throw new APIError('BAD_REQUEST', {
              message: CONSENT_REQUIRED_MESSAGE,
            });
          }
        },
        after: async (sessionRecord, ctx) => {
          const consent = readVerifiedConsentFromHeaders(ctx?.headers);
          if (!consent) return;

          await persistUserConsent({
            userId: sessionRecord.userId,
            termsVersion: consent.termsVersion,
            privacyPolicyVersion: consent.privacyPolicyVersion,
            acceptedAt: new Date(consent.acceptedAt),
            ipAddress: sessionRecord.ipAddress ?? null,
            userAgent: sessionRecord.userAgent ?? null,
            source: ctx?.path?.startsWith('/callback/') ? 'oauth' : 'web',
          });
        },
      },
    },
  },

  // Users can register/sign in, but role assignment is only performed by the
  // super-admin API (or the one-time configured bootstrap email).
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        input: false,
        defaultValue: 'USER',
      },
      mobile: {
        type: 'string',
        required: false,
        input: true,
      },
      mobileVerified: {
        type: 'boolean',
        defaultValue: false,
        input: false,
      },
      isActive: {
        type: 'boolean',
        defaultValue: true,
        input: false,
      },
    },
  },

  socialProviders,


});
