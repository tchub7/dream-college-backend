import { Router, type Request, type Response } from 'express';
import { desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { enquiryLeadsTable } from '../../db/schema/leads/enquiryLeads.schema.js';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../utils/ApiError.js';
import { created, ok } from '../../utils/ApiResponse.js';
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

export const publicLeadsRouter = Router();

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

    const [lead] = await db
      .insert(enquiryLeadsTable)
      .values({
        name: parsed.data.name,
        mobile: parsed.data.mobile,
        course: parsed.data.course,
        source: parsed.data.source,
      })
      .returning();

    return created(res, 'Enquiry submitted successfully. Our team will contact you shortly.', lead);
  }),
);

export const adminLeadsRouter = Router();
adminLeadsRouter.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));

adminLeadsRouter.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    const items = await db
      .select()
      .from(enquiryLeadsTable)
      .orderBy(desc(enquiryLeadsTable.createdAt))
      .limit(200);
    return ok(res, 'Enquiry leads fetched successfully', {
      items,
      total: items.length,
    });
  }),
);
