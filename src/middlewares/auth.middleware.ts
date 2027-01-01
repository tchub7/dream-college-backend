import type { RequestHandler } from 'express';
import { auth } from '../config/auth.js';
import { db } from '../config/database.js';

import { eq } from 'drizzle-orm';
import { ApiError } from '../utils/ApiError.js';
import { usersTable } from '../db/index.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: { id: string; role: 'SUPER_ADMIN' | 'ADMIN' | 'USER' };
    }
  }
}
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers))
    if (typeof value === 'string') headers.set(key, value);

  const session = await auth.api.getSession({ headers });

  if (!session)
    return next(
      new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'),
    );

  const [users] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, session.user.id))
    .limit(1);
  if (!users)
    return next(
      new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'),
    );
  req.authUser = { id: session.user.id, role: users.role };
  next();
};
