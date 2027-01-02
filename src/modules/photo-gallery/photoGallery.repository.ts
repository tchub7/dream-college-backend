import { and, asc, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import { db } from '../../config/database.js';
import {
  galleryItemsTable,
  type GalleryCategory,
  type GalleryItemRecord,
  type NewGalleryItemRecord,
} from '../../db/schema/gallery/gallery.schema.js';

export const photoGalleryRepository = {
  async listPublic(filters: {
    search?: string | undefined;
    category?: GalleryCategory | undefined;
  }): Promise<GalleryItemRecord[]> {
    const conditions: SQL[] = [eq(galleryItemsTable.isPublished, true)];

    if (filters.category) {
      conditions.push(eq(galleryItemsTable.category, filters.category));
    }

    const q = filters.search?.trim();
    if (q) {
      const pattern = `%${q}%`;
      const searchExpr = or(
        ilike(galleryItemsTable.title, pattern),
        ilike(galleryItemsTable.caption, pattern),
        ilike(galleryItemsTable.eventDate, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    return db
      .select()
      .from(galleryItemsTable)
      .where(and(...conditions))
      .orderBy(
        desc(galleryItemsTable.isFeatured),
        asc(galleryItemsTable.sortOrder),
        desc(galleryItemsTable.createdAt),
      );
  },

  async listAdmin(filters: {
    search?: string | undefined;
    category?: GalleryCategory | undefined;
  }): Promise<GalleryItemRecord[]> {
    const conditions: SQL[] = [];

    if (filters.category) {
      conditions.push(eq(galleryItemsTable.category, filters.category));
    }

    const q = filters.search?.trim();
    if (q) {
      const pattern = `%${q}%`;
      const searchExpr = or(
        ilike(galleryItemsTable.title, pattern),
        ilike(galleryItemsTable.caption, pattern),
        ilike(galleryItemsTable.eventDate, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    const query = db.select().from(galleryItemsTable);
    const filtered =
      conditions.length > 0 ? query.where(and(...conditions)) : query;

    return filtered.orderBy(
      desc(galleryItemsTable.isFeatured),
      asc(galleryItemsTable.sortOrder),
      desc(galleryItemsTable.createdAt),
    );
  },

  async findById(id: string): Promise<GalleryItemRecord | null> {
    const [row] = await db
      .select()
      .from(galleryItemsTable)
      .where(eq(galleryItemsTable.id, id))
      .limit(1);
    return row ?? null;
  },

  async create(values: NewGalleryItemRecord): Promise<GalleryItemRecord> {
    const [created] = await db
      .insert(galleryItemsTable)
      .values(values)
      .returning();
    if (!created) {
      throw new Error('Failed to insert gallery item.');
    }
    return created;
  },

  async update(
    id: string,
    patch: Partial<NewGalleryItemRecord>,
  ): Promise<GalleryItemRecord | null> {
    const [updated] = await db
      .update(galleryItemsTable)
      .set(patch)
      .where(eq(galleryItemsTable.id, id))
      .returning();
    return updated ?? null;
  },

  async remove(id: string): Promise<boolean> {
    const deleted = await db
      .delete(galleryItemsTable)
      .where(eq(galleryItemsTable.id, id))
      .returning({ id: galleryItemsTable.id });
    return deleted.length > 0;
  },
};
