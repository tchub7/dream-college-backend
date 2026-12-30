import type { HttpStatusCode } from '../constants/httpStatus.js';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: HttpStatusCode,
    message: string,
    public readonly code: string = 'API_ERROR',
    public readonly details?: unknown,
  ) {
    super(message);

    this.name = 'ApiError';

    Error.captureStackTrace?.(this, this.constructor);
  }
}
