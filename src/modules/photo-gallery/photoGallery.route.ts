import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { photoGalleryController } from './photoGallery.controller.js';

export const publicGalleryRouter = Router();
publicGalleryRouter.get('/', photoGalleryController.listPublic);

export const adminGalleryRouter = Router();
adminGalleryRouter.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));
adminGalleryRouter.get('/', photoGalleryController.listAdmin);
adminGalleryRouter.post('/', photoGalleryController.create);
adminGalleryRouter.patch('/:id', photoGalleryController.update);
adminGalleryRouter.delete('/:id', photoGalleryController.remove);
