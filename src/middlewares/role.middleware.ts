import type { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError.js';
export const requireRole =
  (...roles: Array<'SUPER_ADMIN' | 'ADMIN' | 'USER'>): RequestHandler =>
  (req, _res, next) =>
    !req.authUser
      ? next(new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'))
      : roles.includes(req.authUser.role)
        ? next()
        : next(new ApiError(403, 'Insufficient permissions', 'FORBIDDEN'));
