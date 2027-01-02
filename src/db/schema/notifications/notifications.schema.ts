import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';

export const notificationCategoryEnum = pgEnum('notification_category', [
  'ARMY',
  'NAVY',
  'AIR_FORCE',
  'DEFENCE',
  'NEET_JEE',
  'POLICE',
  'GOVT_JOB',
  'ADMIT_CARD',
  'RESULT',
  'OTHER',
]);

export const notificationStatusEnum = pgEnum('notification_status', [
  'ACTIVE',
  'DRAFT',
  'CLOSED',
]);

export interface NotificationAttachment {
  id: string;
  name: string;
  url: string;
  contentType: string;
  size: number;
}

export const jobNotificationsTable = pgTable(
  'job_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 160 }).notNull(),
    title: varchar('title', { length: 220 }).notNull(),
    organization: varchar('organization', { length: 180 }).notNull(),
    category: notificationCategoryEnum('category').notNull().default('DEFENCE'),
    status: notificationStatusEnum('status').notNull().default('ACTIVE'),
    summary: text('summary').notNull(),
    description: text('description').notNull(),
    vacancies: varchar('vacancies', { length: 80 }),
    qualification: text('qualification'),
    ageLimit: varchar('age_limit', { length: 120 }),
    salary: varchar('salary', { length: 120 }),
    location: varchar('location', { length: 120 }),
    applicationFee: varchar('application_fee', { length: 120 }),
    selectionProcess: text('selection_process'),
    requirements: jsonb('requirements')
      .$type<string[]>()
      .notNull()
      .default([]),
    publishedAt: timestamp('published_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    startDate: varchar('start_date', { length: 60 }),
    lastDate: varchar('last_date', { length: 60 }),
    examDate: varchar('exam_date', { length: 60 }),
    pdfUrl: text('pdf_url'),
    applyUrl: text('apply_url'),
    attachments: jsonb('attachments')
      .$type<NotificationAttachment[]>()
      .notNull()
      .default([]),
    showInRibbon: boolean('show_in_ribbon').notNull().default(false),
    isPinned: boolean('is_pinned').notNull().default(false),
    createdBy: uuid('created_by').references(() => usersTable.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('job_notifications_slug_unique').on(table.slug),
    index('job_notifications_status_idx').on(table.status),
    index('job_notifications_ribbon_idx').on(table.showInRibbon, table.status),
    index('job_notifications_category_idx').on(table.category),
  ],
);

export type NotificationCategory =
  (typeof notificationCategoryEnum.enumValues)[number];
export type NotificationStatus =
  (typeof notificationStatusEnum.enumValues)[number];
export type JobNotificationRecord = typeof jobNotificationsTable.$inferSelect;
export type NewJobNotificationRecord = typeof jobNotificationsTable.$inferInsert;
