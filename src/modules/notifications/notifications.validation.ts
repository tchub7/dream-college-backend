import { z } from 'zod';
import {
  notificationCategoryEnum,
  notificationStatusEnum,
} from '../../db/schema/notifications/notifications.schema.js';

const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid URL starting with https:// or http://')
  .refine(
    (value) => value.startsWith('https://') || value.startsWith('http://'),
    'Only http:// and https:// URLs are allowed.',
  );

const optionalUrlSchema = z
  .union([httpUrlSchema, z.literal(''), z.null()])
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

const optionalTextSchema = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const attachmentSchema = z.object({
  id: z.string().min(1).max(300),
  name: z.string().trim().min(1).max(200),
  url: httpUrlSchema,
  contentType: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
  size: z.number().int().min(1).max(20 * 1024 * 1024),
});

export const createNotificationSchema = z.object({
  title: z.string().trim().min(3, 'Enter a notification title.').max(220),
  organization: z.string().trim().min(2, 'Enter the organization name.').max(180),
  category: z.enum(notificationCategoryEnum.enumValues).default('DEFENCE'),
  status: z.enum(notificationStatusEnum.enumValues).default('ACTIVE'),
  summary: z.string().trim().min(5, 'Enter a short summary.').max(400),
  description: z.string().trim().min(10, 'Enter full notification details.').max(10000),
  vacancies: optionalTextSchema(80),
  qualification: optionalTextSchema(1000),
  ageLimit: optionalTextSchema(120),
  salary: optionalTextSchema(120),
  location: optionalTextSchema(120),
  applicationFee: optionalTextSchema(120),
  selectionProcess: optionalTextSchema(2000),
  requirements: z
    .array(z.string().trim().min(1).max(300))
    .max(25, 'Maximum 25 requirement items allowed.')
    .default([]),
  startDate: optionalTextSchema(60),
  lastDate: optionalTextSchema(60),
  examDate: optionalTextSchema(60),
  pdfUrl: optionalUrlSchema,
  applyUrl: optionalUrlSchema,
  attachments: z
    .array(attachmentSchema)
    .max(3, 'You can attach at most 3 files (images or PDFs).')
    .default([]),
  showInRibbon: z.boolean().default(false),
  isPinned: z.boolean().default(false),
});

export const updateNotificationSchema = createNotificationSchema.partial();

export const publicListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.enum(notificationCategoryEnum.enumValues).optional(),
  includeClosed: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const adminListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.enum(notificationCategoryEnum.enumValues).optional(),
  status: z.enum(notificationStatusEnum.enumValues).optional(),
});

export const notificationIdSchema = z.object({
  id: z.string().uuid('Invalid notification id'),
});

export const notificationIdOrSlugSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(180),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type UpdateNotificationInput = z.infer<typeof updateNotificationSchema>;
