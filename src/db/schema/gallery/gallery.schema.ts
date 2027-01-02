import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';

export const galleryCategoryEnum = pgEnum('gallery_category', [
  'CAMPUS',
  'TRAINING',
  'SELECTIONS',
  'EVENTS',
  'HOSTEL',
  'CLASSROOM',
  'OTHER',
]);

export const galleryItemsTable = pgTable(
  'gallery_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 180 }).notNull(),
    caption: text('caption'),
    category: galleryCategoryEnum('category').notNull().default('CAMPUS'),
    imageUrl: text('image_url').notNull(),
    storageId: varchar('storage_id', { length: 300 }),
    altText: varchar('alt_text', { length: 240 }),
    eventDate: varchar('event_date', { length: 60 }),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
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
    index('gallery_items_published_idx').on(table.isPublished),
    index('gallery_items_category_idx').on(table.category),
    index('gallery_items_featured_idx').on(table.isFeatured, table.sortOrder),
  ],
);

export type GalleryCategory = (typeof galleryCategoryEnum.enumValues)[number];
export type GalleryItemRecord = typeof galleryItemsTable.$inferSelect;
export type NewGalleryItemRecord = typeof galleryItemsTable.$inferInsert;
