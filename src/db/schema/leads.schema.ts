import { pgTable, uuid, varchar, timestamp, pgEnum } from 'drizzle-orm/pg-core';

export const leadSourceEnum = pgEnum('lead_source', [
  'website',
  'neet',
  'jee',
  'army',
  'navy',
  'airforce',
]);

export const leads = pgTable('leads', {
  id: uuid('id').defaultRandom().primaryKey(),

  mobile: varchar('mobile', { length: 10 }).notNull(),

  source: leadSourceEnum('source').notNull(),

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
});
