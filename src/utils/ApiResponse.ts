import type { Response } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';

export const ok = <T>(
  res: Response,
  message: string,
  data: T,
  meta: Record<string, unknown> | null = null,
) => {
  return res.status(HTTP_STATUS.OK).json({
    success: true,
    message,
    data,
    meta,
  });
};

export const created = <T>(res: Response, message: string, data: T) => {
  return res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message,
    data,
    meta: null,
  });
};

export const noContent = (res: Response) => {
  return res.status(HTTP_STATUS.NO_CONTENT).send();
};
