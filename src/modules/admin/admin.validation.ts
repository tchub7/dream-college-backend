import { z } from 'zod';

export const adminRoleSchema = z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']);

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(120).default(''),
  role: adminRoleSchema.optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const createAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(128),
  role: adminRoleSchema.default('USER'),
  mobile: z
    .union([
      z.string().trim().regex(/^\+?[1-9]\d{6,14}$/),
      z.null(),
    ])
    .optional(),
});

export const updateAdminUserSchema = z
  .object({
    role: adminRoleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.role !== undefined || value.isActive !== undefined, {
    message: 'At least one field must be provided',
  });

export const adminUserIdSchema = z.object({ id: z.uuid() });
export const uploadIdSchema = z.object({
  id: z.string().min(1).max(220).regex(/^[a-zA-Z0-9._-]+$/),
});

export type AdminCreateUserInput = z.infer<typeof createAdminUserSchema>;
export type AdminUpdateUserInput = z.infer<typeof updateAdminUserSchema>;
