import type { RequestHandler } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../config/auth.js';
import { ApiError } from '../utils/ApiError.js';
import type { UserRole } from '../db/schema/users/users.schema.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { API_MESSAGES, ERROR_CODES } from '../constants/apiMessages.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: UserRole;
      };
    }
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    return next(
      new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        API_MESSAGES.AUTH.UNAUTHORIZED,
        ERROR_CODES.UNAUTHENTICATED,
      ),
    );
  }

  if (!session.user.isActive) {
    return next(
      new ApiError(
        HTTP_STATUS.FORBIDDEN,
        API_MESSAGES.AUTH.ACCOUNT_DEACTIVATED,
        ERROR_CODES.ACCOUNT_DEACTIVATED,
      ),
    );
  }

  req.authUser = {
    id: session.user.id,
    role: session.user.role as UserRole,
  };

  next();
};

export const requireRole = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.authUser) {
      return next(
        new ApiError(
          HTTP_STATUS.UNAUTHORIZED,
          API_MESSAGES.AUTH.UNAUTHORIZED,
          ERROR_CODES.UNAUTHENTICATED,
        ),
      );
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      return next(
        new ApiError(
          HTTP_STATUS.FORBIDDEN,
          API_MESSAGES.AUTH.FORBIDDEN,
          ERROR_CODES.FORBIDDEN,
        ),
      );
    }

    next();
  };
};
