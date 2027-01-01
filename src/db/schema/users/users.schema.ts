import { sql } from 'drizzle-orm';
import {
  pgEnum,
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  text,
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
    name: text('name').notNull(),
    email: varchar('email', { length: 255 }),
    mobile: varchar('mobile', { length: 20 }),
    role: userRoleEnum('role').notNull().default('USER'),
    image: text('image'),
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
    index('users_mobile_idx').on(table.mobile),
    uniqueIndex('users_verified_mobile_unique')
      .on(table.mobile)
      .where(sql`${table.mobileVerified} = true AND ${table.mobile} IS NOT NULL`),
  ],
);

// Drizzle SSOT row types (DB / Repository matrame vadali)
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserRecord = typeof usersTable.$inferSelect;
export type NewUserRecord = typeof usersTable.$inferInsert;
export type SafeUserRecord = Omit<UserRecord, 'passwordHash' | 'deletedAt'>;
