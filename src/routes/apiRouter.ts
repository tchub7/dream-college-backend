import { Router } from 'express';
import { userRouter } from '../modules/user/users.route.js';
import { adminRouter } from '../modules/admin/admin.route.js';
import { authMetaRouter } from '../modules/auth/auth.route.js';

const apiRouter = Router();

// apiRouter.use('/students', studentRouter);
apiRouter.use('/auth', authMetaRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/admin', adminRouter);

export default apiRouter;
