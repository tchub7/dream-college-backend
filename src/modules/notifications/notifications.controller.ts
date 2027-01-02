import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { created, noContent, ok } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { notificationsService } from './notifications.service.js';
import {
  adminListQuerySchema,
  createNotificationSchema,
  notificationIdOrSlugSchema,
  notificationIdSchema,
  publicListQuerySchema,
  updateNotificationSchema,
} from './notifications.validation.js';

export const notificationsController = {
  listPublic: asyncHandler(async (req: Request, res: Response) => {
    const parsed = publicListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid query parameters',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const items = await notificationsService.listPublic(parsed.data);
    return ok(res, 'Notifications fetched successfully', {
      items,
      total: items.length,
    });
  }),

  listRibbon: asyncHandler(async (_req: Request, res: Response) => {
    const items = await notificationsService.listRibbon();
    return ok(res, 'Ribbon notifications fetched successfully', {
      items,
      total: items.length,
    });
  }),

  getPublic: asyncHandler(async (req: Request, res: Response) => {
    const parsed = notificationIdOrSlugSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid notification identifier',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const item = await notificationsService.getPublicByIdOrSlug(
      parsed.data.idOrSlug,
    );
    return ok(res, 'Notification fetched successfully', item);
  }),

  listAdmin: asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid query parameters',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const items = await notificationsService.listAdmin(parsed.data);
    return ok(res, 'Admin notifications fetched successfully', {
      items,
      total: items.length,
    });
  }),

  getAdmin: asyncHandler(async (req: Request, res: Response) => {
    const parsed = notificationIdSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid notification id',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const item = await notificationsService.getAdminById(parsed.data.id);
    return ok(res, 'Notification fetched successfully', item);
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const parsed = createNotificationSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsed.error.issues[0]?.message ?? 'Validation failed',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const item = await notificationsService.create(
      parsed.data,
      req.authUser?.id ?? null,
    );
    return created(res, 'Notification created successfully', item);
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = notificationIdSchema.safeParse(req.params);
    if (!parsedParams.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid notification id',
        'VALIDATION_ERROR',
        parsedParams.error.issues,
      );
    }
    const parsedBody = updateNotificationSchema.safeParse(req.body);
    if (!parsedBody.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsedBody.error.issues[0]?.message ?? 'Validation failed',
        'VALIDATION_ERROR',
        parsedBody.error.issues,
      );
    }
    const item = await notificationsService.update(
      parsedParams.data.id,
      parsedBody.data,
    );
    return ok(res, 'Notification updated successfully', item);
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const parsed = notificationIdSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid notification id',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    await notificationsService.remove(parsed.data.id);
    return noContent(res);
  }),
};
