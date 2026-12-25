import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError.js';
export const validate =
  (
    schema: ZodType,
    location: 'body' | 'query' | 'params' = 'body',
  ): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req[location]);
    if (!result.success)
      return next(
        new ApiError(
          400,
          'Validation failed',
          'VALIDATION_ERROR',
          result.error.issues,
        ),
      );
    Object.assign(req[location], result.data);
    next();
  };
