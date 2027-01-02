import { Router, type Request, type Response } from 'express';
import { desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import {
  LEAD_STATUSES,
  enquiryLeadsTable,
} from '../../db/schema/leads/enquiryLeads.schema.js';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../utils/ApiError.js';
import { created, noContent, ok } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { normalizeIndianMobile } from '../../utils/normalize-mobile.js';

const createEnquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name.')
    .max(120, 'Name is too long.'),
  mobile: z
    .string()
    .transform(normalizeIndianMobile)
    .pipe(
      z
        .string()
        .regex(
          /^[6-9]\d{9}$/,
          'Please enter a valid 10-digit Indian mobile number.',
        ),
    ),
  course: z
    .union([z.string().trim().max(100), z.null()])
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  source: z
    .enum([
      'website',
      'timer',
      'enquiry-button',
      'neet',
      'jee',
      'army',
      'navy',
      'airforce',
      'dsat',
    ])
    .default('website'),
});

const updateLeadStatusSchema = z.object({
  status: z.enum(LEAD_STATUSES),
});

const leadIdSchema = z.object({
  id: z.string().uuid('Invalid lead id'),
});

const adminLeadsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
});

function formatDayKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDayLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

export const publicLeadsRouter = Router();

/**
 * Create or increment a lead.
 * If the same mobile number submits again, enquiryCount increments atomically (+1)
 * and lastEnquiredAt updates instead of inserting a duplicate row.
 */
publicLeadsRouter.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = createEnquirySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsed.error.issues[0]?.message ?? 'Invalid enquiry details.',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }

    const now = new Date();
    const [lead] = await db
      .insert(enquiryLeadsTable)
      .values({
        name: parsed.data.name,
        mobile: parsed.data.mobile,
        course: parsed.data.course,
        source: parsed.data.source,
        status: 'NEW',
        enquiryCount: 1,
        lastEnquiredAt: now,
      })
      .onConflictDoUpdate({
        target: enquiryLeadsTable.mobile,
        set: {
          enquiryCount: sql`${enquiryLeadsTable.enquiryCount} + 1`,
          lastEnquiredAt: now,
          updatedAt: now,
          name: parsed.data.name,
          source: parsed.data.source,
          course: sql`COALESCE(${parsed.data.course}, ${enquiryLeadsTable.course})`,
        },
      })
      .returning();

    if (!lead) {
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        'Could not save enquiry.',
        'LEAD_SAVE_FAILED',
      );
    }

    const isRepeat = lead.enquiryCount > 1;
    const message = isRepeat
      ? 'Thank you! Your enquiry has been updated. Our team will contact you shortly.'
      : 'Enquiry submitted successfully. Our team will contact you shortly.';

    return created(res, message, { ...lead, isRepeat });
  }),
);

export const adminLeadsRouter = Router();
adminLeadsRouter.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));

adminLeadsRouter.get(
  '/stats',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await db
      .select({
        id: enquiryLeadsTable.id,
        source: enquiryLeadsTable.source,
        status: enquiryLeadsTable.status,
        enquiryCount: enquiryLeadsTable.enquiryCount,
        createdAt: enquiryLeadsTable.createdAt,
        lastEnquiredAt: enquiryLeadsTable.lastEnquiredAt,
      })
      .from(enquiryLeadsTable);

    const now = new Date();
    const todayKey = formatDayKey(now);
    const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);

    // Build 14-day window (oldest -> newest)
    const dailyMap = new Map<
      string,
      { date: string; label: string; uniqueLeads: number; totalEnquiries: number }
    >();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const dayDate = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = formatDayKey(dayDate);
      dailyMap.set(key, {
        date: key,
        label: formatDayLabel(dayDate),
        uniqueLeads: 0,
        totalEnquiries: 0,
      });
    }

    const sourceMap = new Map<string, { source: string; count: number; enquiries: number }>();
    const statusMap = new Map<string, number>();
    for (const st of LEAD_STATUSES) statusMap.set(st, 0);

    let totalEnquiries = 0;
    let repeatLeads = 0;
    let newToday = 0;
    let newLast7d = 0;

    for (const row of rows) {
      totalEnquiries += row.enquiryCount;
      if (row.enquiryCount > 1) repeatLeads += 1;

      const createdKey = formatDayKey(row.createdAt);
      const lastKey = formatDayKey(row.lastEnquiredAt);

      if (createdKey === todayKey) newToday += 1;
      if (row.createdAt >= sevenDaysAgo) newLast7d += 1;

      const createdBucket = dailyMap.get(createdKey);
      if (createdBucket) {
        createdBucket.uniqueLeads += 1;
      }

      const lastBucket = dailyMap.get(lastKey);
      if (lastBucket) {
        lastBucket.totalEnquiries += row.enquiryCount;
      }

      const srcEntry = sourceMap.get(row.source) ?? {
        source: row.source,
        count: 0,
        enquiries: 0,
      };
      srcEntry.count += 1;
      srcEntry.enquiries += row.enquiryCount;
      sourceMap.set(row.source, srcEntry);

      statusMap.set(row.status, (statusMap.get(row.status) ?? 0) + 1);
    }

    return ok(res, 'Lead statistics fetched successfully', {
      totalLeads: rows.length,
      totalEnquiries,
      repeatLeads,
      newToday,
      newLast7d,
      dailyTrend: Array.from(dailyMap.values()),
      bySource: Array.from(sourceMap.values()).sort(
        (a, b) => b.enquiries - a.enquiries,
      ),
      byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
    });
  }),
);

adminLeadsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminLeadsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid query parameters',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }

    const conditions: SQL[] = [];
    if (parsed.data.status) {
      conditions.push(eq(enquiryLeadsTable.status, parsed.data.status));
    }
    const q = parsed.data.search?.trim();
    if (q) {
      const pattern = `%${q}%`;
      const searchExpr = or(
        ilike(enquiryLeadsTable.name, pattern),
        ilike(enquiryLeadsTable.mobile, pattern),
        ilike(enquiryLeadsTable.course, pattern),
        ilike(enquiryLeadsTable.source, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    const baseQuery = db.select().from(enquiryLeadsTable);
    const filtered =
      conditions.length > 0 ? baseQuery.where(andOrPass(conditions)) : baseQuery;

    const items = await filtered
      .orderBy(desc(enquiryLeadsTable.lastEnquiredAt))
      .limit(300);

    return ok(res, 'Enquiry leads fetched successfully', {
      items,
      total: items.length,
    });
  }),
);

function andOrPass(conditions: SQL[]): SQL {
  if (conditions.length === 1 && conditions[0]) return conditions[0];
  return sql.join(conditions, sql` AND `);
}

adminLeadsRouter.patch(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = leadIdSchema.safeParse(req.params);
    if (!parsedParams.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid lead id',
        'VALIDATION_ERROR',
        parsedParams.error.issues,
      );
    }
    const parsedBody = updateLeadStatusSchema.safeParse(req.body);
    if (!parsedBody.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid status',
        'VALIDATION_ERROR',
        parsedBody.error.issues,
      );
    }

    const [updated] = await db
      .update(enquiryLeadsTable)
      .set({ status: parsedBody.data.status })
      .where(eq(enquiryLeadsTable.id, parsedParams.data.id))
      .returning();

    if (!updated) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found', 'NOT_FOUND');
    }
    return ok(res, 'Lead status updated successfully', updated);
  }),
);

adminLeadsRouter.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = leadIdSchema.safeParse(req.params);
    if (!parsedParams.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid lead id',
        'VALIDATION_ERROR',
        parsedParams.error.issues,
      );
    }
    const deleted = await db
      .delete(enquiryLeadsTable)
      .where(eq(enquiryLeadsTable.id, parsedParams.data.id))
      .returning({ id: enquiryLeadsTable.id });

    if (deleted.length === 0) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found', 'NOT_FOUND');
    }
    return noContent(res);
  }),
);
