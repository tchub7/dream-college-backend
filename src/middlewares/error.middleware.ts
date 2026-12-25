import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../config/logger.js';
export const errorMiddleware: ErrorRequestHandler = (
  error,
  req,
  res,
  _next,
) => {
  const apiError =
    error instanceof ApiError
      ? error
      : error instanceof ZodError
        ? new ApiError(
            400,
            'Validation failed',
            'VALIDATION_ERROR',
            error.issues,
          )
        : new ApiError(500, 'Internal server error');
  if (apiError.statusCode >= 500)
    logger.error({ err: error, path: req.path }, 'Unhandled request error');
  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    errors: apiError.details ?? [],
    code: apiError.code,
  });
};
