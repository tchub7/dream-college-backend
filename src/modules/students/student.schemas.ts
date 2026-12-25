import { z } from 'zod';
const indianMobile = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Use a valid 10-digit Indian mobile number');
const uuid = z.uuid();
const year = z.coerce
  .number()
  .int()
  .min(1950)
  .max(new Date().getFullYear() + 1);
export const educationSchema = z
  .object({
    id: uuid.optional(),
    qualification: z.string().trim().min(1).max(120),
    institution: z.string().trim().min(1).max(180),
    passingYear: year,
    percentage: z.coerce.number().min(0).max(100).nullable().optional(),
    grade: z.string().trim().max(20).nullable().optional(),
  })
  .strict();
export const familySchema = z
  .object({
    id: uuid.optional(),
    name: z.string().trim().min(1).max(160),
    relationType: z.enum([
      'FATHER',
      'MOTHER',
      'SPOUSE',
      'SIBLING',
      'GUARDIAN',
      'OTHER',
    ]),
    occupation: z.string().trim().max(120).nullable().optional(),
    contactNumber: indianMobile.nullable().optional(),
  })
  .strict();
export const addressSchema = z
  .object({ houseNo: z.string().trim().min(1).max(80), villageId: uuid })
  .strict();
export const studentCreateSchema = z
  .object({
    studentCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,40}$/),
    fullName: z.string().trim().min(2).max(160),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(200),
    avatarUrl: z.url().nullable().optional(),
    mobile: indianMobile,
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
      .nullable()
      .optional(),
    forceId: uuid,
    jobId: uuid,
    address: addressSchema,
    education: z.array(educationSchema).max(10).default([]),
    family: z.array(familySchema).max(12).default([]),
    status: z.enum(['draft', 'published']).default('draft'),
    featured: z.boolean().default(false),
  })
  .strict();
export const studentUpdateSchema = studentCreateSchema
  .partial()
  .extend({
    education: z.array(educationSchema).max(10).optional(),
    family: z.array(familySchema).max(12).optional(),
    address: addressSchema.optional(),
  })
  .strict();
export const listSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    forceId: uuid.optional(),
    category: z.string().trim().max(80).optional(),
    joiningYear: year.optional(),
    featured: z.coerce.boolean().optional(),
    sort: z.enum(['createdAt', 'fullName', 'joiningYear']).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();
export const mobileSchema = z.object({ mobile: indianMobile }).strict();
export const otpSchema = mobileSchema
  .extend({ otp: z.string().regex(/^\d{6}$/) })
  .strict();
