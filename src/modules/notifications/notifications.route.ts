import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { notificationsController } from './notifications.controller.js';

export const publicNotificationsRouter = Router();
publicNotificationsRouter.get('/', notificationsController.listPublic);
publicNotificationsRouter.get('/ribbon', notificationsController.listRibbon);
publicNotificationsRouter.get('/:idOrSlug', notificationsController.getPublic);

export const adminNotificationsRouter = Router();
adminNotificationsRouter.use(
  requireAuth,
  requireRole('ADMIN', 'SUPER_ADMIN'),
);
adminNotificationsRouter.get('/', notificationsController.listAdmin);
adminNotificationsRouter.post('/', notificationsController.create);
adminNotificationsRouter.get('/:id', notificationsController.getAdmin);
adminNotificationsRouter.patch('/:id', notificationsController.update);
adminNotificationsRouter.delete('/:id', notificationsController.remove);
