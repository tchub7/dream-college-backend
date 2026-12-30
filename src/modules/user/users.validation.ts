import type { RequestHandler } from 'express';
import { z, type ZodType } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email('Invalid email address'));

const mobileSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid mobile number format')
  .max(15);

export const userIdParamSchema = z.object({
  id: z.uuid('Invalid user id format'),
});

// Admin / internal user creation (at least one identifier required)
export const createUserBodySchema = z
  .object({
    email: emailSchema.optional(),
    mobile: mobileSchema.optional(),
    password: z.string().min(8).max(128).optional(),
  })
  .strict()
  .refine((data) => Boolean(data.email || data.mobile), {
    message: 'Either email or mobile is required',
    path: ['email'],
  });

// PUT /users/:id (full replacement)
export const replaceUserBodySchema = z
  .object({
    email: emailSchema.nullable(),
    mobile: mobileSchema.nullable(),
    isActive: z.boolean(),
  })
  .strict()
  .refine((data) => Boolean(data.email || data.mobile), {
    message: 'At least one of email or mobile must remain set',
    path: ['email'],
  });

// PATCH /users/:id (partial update)
export const patchUserBodySchema = z
  .object({
    email: emailSchema.nullable().optional(),
    mobile: mobileSchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.email !== undefined ||
      data.mobile !== undefined ||
      data.isActive !== undefined,
    { message: 'At least one field must be provided for PATCH' },
  );

export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return next(parsed.error);
    req.body = parsed.data;
    next();
  };

export const validateParams =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) return next(parsed.error);
    next();
  };

export type CreateUserInput = z.infer<typeof createUserBodySchema>;
export type ReplaceUserInput = z.infer<typeof replaceUserBodySchema>;
export type PatchUserInput = z.infer<typeof patchUserBodySchema>;
