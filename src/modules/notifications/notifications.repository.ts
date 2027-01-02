import { and, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { db } from '../../config/database.js';
import {
  jobNotificationsTable,
  type JobNotificationRecord,
  type NewJobNotificationRecord,
  type NotificationCategory,
  type NotificationStatus,
} from '../../db/schema/notifications/notifications.schema.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const notificationsRepository = {
  async listPublic(filters: {
    search?: string | undefined;
    category?: NotificationCategory | undefined;
    includeClosed?: boolean | undefined;
  }): Promise<JobNotificationRecord[]> {
    const conditions = [
      filters.includeClosed
        ? inArray(jobNotificationsTable.status, ['ACTIVE', 'CLOSED'])
        : eq(jobNotificationsTable.status, 'ACTIVE'),
    ];

    if (filters.category) {
      conditions.push(eq(jobNotificationsTable.category, filters.category));
    }

    if (filters.search) {
      const pattern = `%${filters.search}%`;
      const searchExpr = or(
        ilike(jobNotificationsTable.title, pattern),
        ilike(jobNotificationsTable.organization, pattern),
        ilike(jobNotificationsTable.summary, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    return db
      .select()
      .from(jobNotificationsTable)
      .where(and(...conditions))
      .orderBy(
        desc(jobNotificationsTable.isPinned),
        desc(jobNotificationsTable.publishedAt),
      );
  },

  async listRibbon(): Promise<
    Array<
      Pick<
        JobNotificationRecord,
        'id' | 'slug' | 'title' | 'summary' | 'category' | 'lastDate' | 'isPinned'
      >
    >
  > {
    return db
      .select({
        id: jobNotificationsTable.id,
        slug: jobNotificationsTable.slug,
        title: jobNotificationsTable.title,
        summary: jobNotificationsTable.summary,
        category: jobNotificationsTable.category,
        lastDate: jobNotificationsTable.lastDate,
        isPinned: jobNotificationsTable.isPinned,
      })
      .from(jobNotificationsTable)
      .where(
        and(
          eq(jobNotificationsTable.status, 'ACTIVE'),
          eq(jobNotificationsTable.showInRibbon, true),
        ),
      )
      .orderBy(
        desc(jobNotificationsTable.isPinned),
        desc(jobNotificationsTable.publishedAt),
      )
      .limit(15);
  },

  async findPublicByIdOrSlug(
    idOrSlug: string,
  ): Promise<JobNotificationRecord | null> {
    const lookup = UUID_REGEX.test(idOrSlug)
      ? or(
          eq(jobNotificationsTable.id, idOrSlug),
          eq(jobNotificationsTable.slug, idOrSlug),
        )
      : eq(jobNotificationsTable.slug, idOrSlug);

    const [row] = await db
      .select()
      .from(jobNotificationsTable)
      .where(
        and(
          lookup,
          inArray(jobNotificationsTable.status, ['ACTIVE', 'CLOSED']),
        ),
      )
      .limit(1);

    return row ?? null;
  },

  async listAdmin(filters: {
    search?: string | undefined;
    category?: NotificationCategory | undefined;
    status?: NotificationStatus | undefined;
  }): Promise<JobNotificationRecord[]> {
    const conditions = [];

    if (filters.category) {
      conditions.push(eq(jobNotificationsTable.category, filters.category));
    }
    if (filters.status) {
      conditions.push(eq(jobNotificationsTable.status, filters.status));
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      const searchExpr = or(
        ilike(jobNotificationsTable.title, pattern),
        ilike(jobNotificationsTable.organization, pattern),
        ilike(jobNotificationsTable.summary, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    return db
      .select()
      .from(jobNotificationsTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(
        desc(jobNotificationsTable.isPinned),
        desc(jobNotificationsTable.updatedAt),
      );
  },

  async findById(id: string): Promise<JobNotificationRecord | null> {
    const [row] = await db
      .select()
      .from(jobNotificationsTable)
      .where(eq(jobNotificationsTable.id, id))
      .limit(1);
    return row ?? null;
  },

  async create(
    data: NewJobNotificationRecord,
  ): Promise<JobNotificationRecord> {
    const [created] = await db
      .insert(jobNotificationsTable)
      .values(data)
      .returning();
    if (!created) {
      throw new Error('Failed to create notification record');
    }
    return created;
  },

  async update(
    id: string,
    patch: Partial<NewJobNotificationRecord>,
  ): Promise<JobNotificationRecord | null> {
    const [updated] = await db
      .update(jobNotificationsTable)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(jobNotificationsTable.id, id))
      .returning();
    return updated ?? null;
  },

  async remove(id: string): Promise<JobNotificationRecord | null> {
    const [deleted] = await db
      .delete(jobNotificationsTable)
      .where(eq(jobNotificationsTable.id, id))
      .returning();
    return deleted ?? null;
  },
};
