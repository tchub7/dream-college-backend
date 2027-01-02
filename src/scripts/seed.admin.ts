import { eq } from 'drizzle-orm';
import { db } from '../config/database.js';
import { usersTable } from '../db/index.js';
import { auth } from '../config/auth.js';
import { createConsentToken } from '../utils/legalConsent.js';

import {
  CONSENT_COOKIE_NAME,
  CURRENT_TERMS_VERSION,
  CURRENT_PRIVACY_POLICY_VERSION,
} from '../constants/legal.js';

async function seedSuperAdmin() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set');
  }

  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, adminEmail))
    .limit(1);

  if (existing.length > 0) {
    console.log('Super Admin already exists. Skipping seed.');
    process.exit(0);
  }
  const { token } = createConsentToken(
    CURRENT_TERMS_VERSION,
    CURRENT_PRIVACY_POLICY_VERSION,
  );

  const created = await auth.api.signUpEmail({
    body: {
      name: 'Super Admin',
      email: adminEmail,
      password: adminPassword,
    },
    headers: new Headers({
      cookie: `${CONSENT_COOKIE_NAME}=${encodeURIComponent(token)}`,
    }),
  });

  await db
    .update(usersTable)
    .set({
      role: 'SUPER_ADMIN',
      emailVerified: true,
    })
    .where(eq(usersTable.id, created.user.id));

  console.log(`Super Admin created: ${adminEmail}`);
  process.exit(0);
}

seedSuperAdmin().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
