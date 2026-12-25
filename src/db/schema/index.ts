import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const dates = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
};
export const roleEnum = pgEnum('role', ['SUPER_ADMIN', 'ADMIN', 'USER']);
export const publicationStatusEnum = pgEnum('publication_status', [
  'draft',
  'published',
]);
export const relationTypeEnum = pgEnum('relation_type', [
  'FATHER',
  'MOTHER',
  'SPOUSE',
  'SIBLING',
  'GUARDIAN',
  'OTHER',
]);
// Better Auth core tables. Keep names and columns synchronized with `npm run auth:generate` when upgrading Better Auth.
export const users = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    role: roleEnum('role').notNull().default('USER'),
    ...dates,
  },
  (t) => [uniqueIndex('user_email_unique').on(t.email)],
);
export const sessions = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    ...dates,
  },
  (t) => [
    uniqueIndex('session_token_unique').on(t.token),
    index('session_user_idx').on(t.userId),
  ],
);
export const accounts = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      withTimezone: true,
    }),
    scope: text('scope'),
    idToken: text('id_token'),
    password: text('password'),
    ...dates,
  },
  (t) => [index('account_user_idx').on(t.userId)],
);
export const verifications = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ...dates,
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);
export const forces = pgTable(
  'forces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 80 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    logoUrl: text('logo_url'),
    ...dates,
  },
  (t) => [uniqueIndex('force_code_unique').on(t.code)],
);
export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    forceId: uuid('force_id')
      .notNull()
      .references(() => forces.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 120 }).notNull(),
    category: varchar('category', { length: 80 }).notNull(),
    joiningYear: integer('joining_year').notNull(),
    ...dates,
  },
  (t) => [
    index('job_force_idx').on(t.forceId),
    index('job_category_idx').on(t.category),
  ],
);
export const states = pgTable('states', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  lgdCode: varchar('lgd_code', { length: 30 }),
  ...dates,
});
export const districts = pgTable('districts', {
  id: uuid('id').defaultRandom().primaryKey(),
  stateId: uuid('state_id')
    .notNull()
    .references(() => states.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 100 }).notNull(),
  lgdCode: varchar('lgd_code', { length: 30 }),
  ...dates,
});
export const mandals = pgTable('mandals', {
  id: uuid('id').defaultRandom().primaryKey(),
  districtId: uuid('district_id')
    .notNull()
    .references(() => districts.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 100 }).notNull(),
  lgdCode: varchar('lgd_code', { length: 30 }),
  ...dates,
});
export const villages = pgTable('villages', {
  id: uuid('id').defaultRandom().primaryKey(),
  mandalId: uuid('mandal_id')
    .notNull()
    .references(() => mandals.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 100 }).notNull(),
  lgdCode: varchar('lgd_code', { length: 30 }),
  ...dates,
});
export const addresses = pgTable('addresses', {
  id: uuid('id').defaultRandom().primaryKey(),
  houseNo: varchar('house_no', { length: 80 }).notNull(),
  villageId: uuid('village_id')
    .notNull()
    .references(() => villages.id, { onDelete: 'restrict' }),
  ...dates,
});
export const students = pgTable(
  'students',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentCode: varchar('student_code', { length: 40 }).notNull(),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    slug: varchar('slug', { length: 200 }).notNull(),
    avatarUrl: text('avatar_url'),
    mobile: varchar('mobile', { length: 13 }).notNull(),
    bloodGroup: varchar('blood_group', { length: 3 }),
    forceId: uuid('force_id')
      .notNull()
      .references(() => forces.id, { onDelete: 'restrict' }),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'restrict' }),
    addressId: uuid('address_id')
      .notNull()
      .references(() => addresses.id, { onDelete: 'restrict' }),
    status: publicationStatusEnum('status').notNull().default('draft'),
    featured: boolean('featured').notNull().default(false),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...dates,
  },
  (t) => [
    uniqueIndex('student_code_unique').on(t.studentCode),
    uniqueIndex('student_slug_unique').on(t.slug),
    index('student_public_idx').on(t.status, t.deletedAt),
    index('student_force_idx').on(t.forceId),
  ],
);
export const studentEducation = pgTable('student_education', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  qualification: varchar('qualification', { length: 120 }).notNull(),
  institution: varchar('institution', { length: 180 }).notNull(),
  passingYear: integer('passing_year').notNull(),
  percentage: numeric('percentage', { precision: 5, scale: 2 }),
  grade: varchar('grade', { length: 20 }),
  ...dates,
});
export const studentFamily = pgTable('student_family', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 160 }).notNull(),
  relationType: relationTypeEnum('relation_type').notNull(),
  occupation: varchar('occupation', { length: 120 }),
  contactNumber: varchar('contact_number', { length: 13 }),
  ...dates,
});
export const mobileVerifications = pgTable(
  'mobile_verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    mobileHash: varchar('mobile_hash', { length: 64 }).notNull(),
    otpHash: varchar('otp_hash', { length: 64 }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    authorizationTokenHash: varchar('authorization_token_hash', { length: 64 }),
    authorizationExpiresAt: timestamp('authorization_expires_at', {
      withTimezone: true,
    }),
    ...dates,
  },
  (t) => [index('mobile_verification_mobile_idx').on(t.mobileHash)],
);
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: text('actor_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  action: varchar('action', { length: 100 }).notNull(),
  resourceType: varchar('resource_type', { length: 80 }).notNull(),
  resourceId: text('resource_id'),
  ipAddress: varchar('ip_address', { length: 64 }),
  ...dates,
});

// leads schema

export * from './leads.schema.js';
