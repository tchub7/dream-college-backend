import {
  pgEnum,
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'USER',
  'ADMIN',
  'SUPER_ADMIN',
]);

export const usersTable = pgTable(
  'users',
  {
    // Primary Key
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }),
    mobile: varchar('mobile', { length: 15 }),
    passwordHash: varchar('password_hash', {
      length: 255,
    }),
    role: userRoleEnum('role').notNull().default('USER'),
    emailVerified: boolean('email_verified').notNull().default(false),
    mobileVerified: boolean('mobile_verified').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp('deleted_at', {
      withTimezone: true,
    }),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    uniqueIndex('users_mobile_unique').on(table.mobile),
  ],
);

// Drizzle SSOT row types (DB / Repository matrame vadali)
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserRecord = typeof usersTable.$inferSelect;
export type NewUserRecord = typeof usersTable.$inferInsert;
export type SafeUserRecord = Omit<UserRecord, 'passwordHash' | 'deletedAt'>;
