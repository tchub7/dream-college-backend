import type { Response } from 'express';
export const ok = <T>(
  res: Response,
  status: number,
  message: string,
  data: T,
  meta: Record<string, unknown> | null = null,
) => res.status(status).json({ success: true, message, data, meta });
