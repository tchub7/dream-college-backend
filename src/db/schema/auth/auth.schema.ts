import { relations } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  index,
  uniqueIndex,
  uuid,
  boolean,
  varchar,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';

export const session = pgTable(
  'session',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_userId_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      withTimezone: true,
    }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index('account_userId_idx').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index('verification_identifier_idx').on(table.identifier),
    index('verification_expiresAt_idx').on(table.expiresAt),
  ],
);

export const userConsents = pgTable(
  'user_consents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    termsAccepted: boolean('terms_accepted').notNull(),
    privacyPolicyAccepted: boolean('privacy_policy_accepted').notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    termsVersion: varchar('terms_version', { length: 32 }).notNull(),
    privacyPolicyVersion: varchar('privacy_policy_version', {
      length: 32,
    }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    source: varchar('source', { length: 32 }).notNull().default('web'),
  },
  (table) => [
    index('user_consents_userId_idx').on(table.userId),
    uniqueIndex('user_consents_user_versions_unique').on(
      table.userId,
      table.termsVersion,
      table.privacyPolicyVersion,
    ),
  ],
);

export const userRelations = relations(usersTable, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  consents: many(userConsents),
}));

export const userConsentRelations = relations(userConsents, ({ one }) => ({
  user: one(usersTable, {
    fields: [userConsents.userId],
    references: [usersTable.id],
  }),
}));

export type UserConsentRecord = typeof userConsents.$inferSelect;
export type NewUserConsentRecord = typeof userConsents.$inferInsert;

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(usersTable, {
    fields: [session.userId],
    references: [usersTable.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(usersTable, {
    fields: [account.userId],
    references: [usersTable.id],
  }),
}));
