import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => usersTable.id, {
        onDelete: 'cascade',
      }),
    // EMAIL or MOBILE
    type: varchar('type', { length: 20 }).notNull(),
    // Hashed OTP
    tokenHash: varchar('token_hash', {
      length: 255,
    }).notNull(),
    // OTP expiry
    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),
    // Failed verification attempts
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    // Successful verification
    verifiedAt: timestamp('verified_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('verification_tokens_user_id_idx').on(table.userId),
    index('verification_tokens_expires_at_idx').on(table.expiresAt),
  ],
);
