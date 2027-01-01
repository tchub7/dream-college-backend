import { Router } from 'express';
import { userRouter } from '../modules/user/users.route.js';

const apiRouter = Router();

// apiRouter.use('/students', studentRouter);
apiRouter.use('/users', userRouter);

export default apiRouter;
