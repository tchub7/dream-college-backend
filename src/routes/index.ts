import { Router } from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth } from '../config/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validation.middleware.js';
import {
  galleryDetail,
  listGallery,
  privateGalleryDetail,
  requestVerification,
  verifyMobile,
} from '../modules/gallery/gallery.controller.js';
import {
  createStudent,
  deleteStudent,
  getStudent,
  listStudents,
  purgeStudent,
  restoreStudent,
  setPublication,
  updateStudent,
} from '../modules/students/student.controller.js';
import {
  listSchema,
  mobileSchema,
  otpSchema,
  studentCreateSchema,
  studentUpdateSchema,
} from '../modules/students/student.schemas.js';

import { z } from 'zod';

const id = z.object({ id: z.uuid() }).strict();
const slug = z
  .object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) })
  .strict();
export const apiRouter = Router();
apiRouter.all('/auth/*splat', toNodeHandler(auth));
apiRouter.get(
  '/gallery',
  validate(listSchema, 'query'),
  asyncHandler(listGallery),
);
apiRouter.get(
  '/gallery/:slug',
  validate(slug, 'params'),
  asyncHandler(galleryDetail),
);
apiRouter.post(
  '/gallery/verification/request',
  validate(mobileSchema),
  asyncHandler(requestVerification),
);
apiRouter.post(
  '/gallery/verification/verify',
  validate(otpSchema),
  asyncHandler(verifyMobile),
);
apiRouter.get(
  '/gallery/:slug/private',
  validate(slug, 'params'),
  asyncHandler(privateGalleryDetail),
);
apiRouter.use('/students', requireAuth, requireRole('SUPER_ADMIN', 'ADMIN'));
apiRouter.get(
  '/students',
  validate(listSchema, 'query'),
  asyncHandler(listStudents),
);
apiRouter.post(
  '/students',
  validate(studentCreateSchema),
  asyncHandler(createStudent),
);
apiRouter.get(
  '/students/:id',
  validate(id, 'params'),
  asyncHandler(getStudent),
);
apiRouter.patch(
  '/students/:id',
  validate(id, 'params'),
  validate(studentUpdateSchema),
  asyncHandler(updateStudent),
);
apiRouter.delete(
  '/students/:id',
  validate(id, 'params'),
  asyncHandler(deleteStudent),
);
apiRouter.post(
  '/students/:id/restore',
  requireRole('SUPER_ADMIN'),
  validate(id, 'params'),
  asyncHandler(restoreStudent),
);
apiRouter.delete(
  '/students/:id/permanent',
  requireRole('SUPER_ADMIN'),
  validate(id, 'params'),
  asyncHandler(purgeStudent),
);
apiRouter.patch(
  '/students/:id/publication',
  validate(id, 'params'),
  validate(z.object({ status: z.enum(['draft', 'published']) }).strict()),
  asyncHandler(setPublication),
);

//  LEADS
import leadsRouter from '../modules/leads/leads.route.js';

// Leads route
apiRouter.use('/leads', leadsRouter);

// Students routes

