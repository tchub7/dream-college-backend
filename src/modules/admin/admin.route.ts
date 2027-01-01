import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { adminController } from './admin.controller.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));
adminRouter.get('/overview', adminController.overview);
adminRouter.get('/users', adminController.listUsers);
adminRouter.post('/users', adminController.createUser);
adminRouter.get('/users/:id', adminController.getUser);
adminRouter.patch('/users/:id', adminController.updateUser);
adminRouter.get('/uploads', adminController.listUploads);
adminRouter.post('/uploads', adminController.upload);
adminRouter.delete('/uploads/:id', adminController.deleteUpload);
