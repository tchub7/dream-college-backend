import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { usersTable } from '../../db/schema/users/users.schema.js';
import {
  getLatestUserConsent,
  hasCurrentUserConsent,
  persistUserConsent,
} from '../../utils/legalConsent.js';

export interface UserVerificationProfile {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  emailVerified: boolean;
  mobileVerified: boolean;
}

export const authRepository = {
  getLatestConsent: getLatestUserConsent,
  hasCurrentConsent: hasCurrentUserConsent,
  persistConsent: persistUserConsent,

  async findUserVerificationProfile(
    userId: string,
  ): Promise<UserVerificationProfile | null> {
    const [row] = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        mobile: usersTable.mobile,
        emailVerified: usersTable.emailVerified,
        mobileVerified: usersTable.mobileVerified,
      })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    return row ?? null;
  },

  async saveUnverifiedMobile(
    userId: string,
    mobile: string,
  ): Promise<UserVerificationProfile | null> {
    const [updated] = await db
      .update(usersTable)
      .set({
        mobile,
        mobileVerified: false,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, userId))
      .returning({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        mobile: usersTable.mobile,
        emailVerified: usersTable.emailVerified,
        mobileVerified: usersTable.mobileVerified,
      });

    return updated ?? null;
  },
};
