import { index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const enquiryLeadsTable = pgTable(
  'enquiry_leads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    mobile: varchar('mobile', { length: 15 }).notNull(),
    course: varchar('course', { length: 100 }),
    source: varchar('source', { length: 40 }).notNull().default('website'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('enquiry_leads_mobile_idx').on(table.mobile),
    index('enquiry_leads_created_at_idx').on(table.createdAt),
  ],
);

export type EnquiryLeadRecord = typeof enquiryLeadsTable.$inferSelect;
export type NewEnquiryLeadRecord = typeof enquiryLeadsTable.$inferInsert;
