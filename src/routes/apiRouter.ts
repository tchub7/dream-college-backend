import { Router } from 'express';
import { userRouter } from '../modules/user/users.route.js';
import { adminRouter } from '../modules/admin/admin.route.js';
import { authMetaRouter } from '../modules/auth/auth.route.js';
import {
  adminNotificationsRouter,
  publicNotificationsRouter,
} from '../modules/notifications/notifications.route.js';
import {
  adminGalleryRouter,
  publicGalleryRouter,
} from '../modules/photo-gallery/photoGallery.route.js';
import {
  adminLeadsRouter,
  publicLeadsRouter,
} from '../modules/enquiries/enquiries.route.js';

const apiRouter = Router();

// apiRouter.use('/students', studentRouter);
apiRouter.use('/auth', authMetaRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/leads', publicLeadsRouter);
apiRouter.use('/admin/leads', adminLeadsRouter);
apiRouter.use('/notifications', publicNotificationsRouter);
apiRouter.use('/admin/notifications', adminNotificationsRouter);
apiRouter.use('/gallery', publicGalleryRouter);
apiRouter.use('/admin/gallery', adminGalleryRouter);
apiRouter.use('/admin', adminRouter);

export default apiRouter;
