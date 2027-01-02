import {
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'ENROLLED', 'CLOSED'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const enquiryLeadsTable = pgTable(
  'enquiry_leads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    mobile: varchar('mobile', { length: 15 }).notNull(),
    course: varchar('course', { length: 100 }),
    source: varchar('source', { length: 40 }).notNull().default('website'),
    status: varchar('status', { length: 30 }).notNull().default('NEW'),
    enquiryCount: integer('enquiry_count').notNull().default(1),
    lastEnquiredAt: timestamp('last_enquired_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('enquiry_leads_mobile_unique').on(table.mobile),
    index('enquiry_leads_status_idx').on(table.status),
    index('enquiry_leads_last_enquired_at_idx').on(table.lastEnquiredAt),
    index('enquiry_leads_created_at_idx').on(table.createdAt),
  ],
);

export type EnquiryLeadRecord = typeof enquiryLeadsTable.$inferSelect;
export type NewEnquiryLeadRecord = typeof enquiryLeadsTable.$inferInsert;
