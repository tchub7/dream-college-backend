import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { requireRole } from '../../middlewares/role.middleware.js';
import { usersController } from './users.controller.js';
import {
  createUserBodySchema,
  patchUserBodySchema,
  replaceUserBodySchema,
  userIdParamSchema,
  validateBody,
  validateParams,
} from './users.validation.js';

export const userRouter = Router();

// Create user (admin/invite or open registration depending on your policy)
userRouter.post(
  '/',
  validateBody(createUserBodySchema),
  usersController.create,
);

// Fetch user by id
userRouter.get(
  '/:id',
  requireAuth,
  requireRole('ADMIN', 'SUPER_ADMIN'),
  validateParams(userIdParamSchema),
  usersController.getById,
);

// Full replace (PUT)
userRouter.put(
  '/:id',
  requireAuth,
  requireRole('ADMIN', 'SUPER_ADMIN'),
  validateParams(userIdParamSchema),
  validateBody(replaceUserBodySchema),
  usersController.replace,
);

// Partial update (PATCH)
userRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ADMIN', 'SUPER_ADMIN'),
  validateParams(userIdParamSchema),
  validateBody(patchUserBodySchema),
  usersController.patch,
);

// Soft delete (DELETE)
userRouter.delete(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  validateParams(userIdParamSchema),
  usersController.remove,
);
