import * as schema from './../db/schema/users/users.schema.js';
import { apple, betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';

import { db } from './database.js';
import { env } from './env.js';
import {
  account,
  session,
  verification,
} from '../db/schema/auth/auth.schema.js';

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
  ...{},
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
    defaultCookieAttributes: {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
    },
  },

  secret: env.BETTER_AUTH_SECRET,

  baseURL: env.BETTER_AUTH_URL,

  trustedOrigins: [
    env.APP_URL,
    ...(env.NODE_ENV === 'development' ? ['http://localhost:4000'] : []),
  ],

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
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
