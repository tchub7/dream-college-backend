import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { created, noContent, ok } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { photoGalleryService } from './photoGallery.service.js';
import {
  createGalleryItemSchema,
  galleryIdSchema,
  galleryListQuerySchema,
  updateGalleryItemSchema,
} from './photoGallery.validation.js';

export const photoGalleryController = {
  listPublic: asyncHandler(async (req: Request, res: Response) => {
    const parsed = galleryListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid query parameters',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const items = await photoGalleryService.listPublic({
      search: parsed.data.search,
      category: parsed.data.category,
    });
    return ok(res, 'Gallery photos fetched successfully', {
      items,
      total: items.length,
    });
  }),

  listAdmin: asyncHandler(async (req: Request, res: Response) => {
    const parsed = galleryListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid query parameters',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const items = await photoGalleryService.listAdmin({
      search: parsed.data.search,
      category: parsed.data.category,
    });
    return ok(res, 'Admin gallery photos fetched successfully', {
      items,
      total: items.length,
    });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const parsed = createGalleryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsed.error.issues[0]?.message ?? 'Validation failed',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    const item = await photoGalleryService.create(
      parsed.data,
      req.authUser?.id ?? null,
    );
    return created(res, 'Gallery photo added successfully', item);
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = galleryIdSchema.safeParse(req.params);
    if (!parsedParams.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid gallery item id',
        'VALIDATION_ERROR',
        parsedParams.error.issues,
      );
    }
    const parsedBody = updateGalleryItemSchema.safeParse(req.body);
    if (!parsedBody.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsedBody.error.issues[0]?.message ?? 'Validation failed',
        'VALIDATION_ERROR',
        parsedBody.error.issues,
      );
    }
    const item = await photoGalleryService.update(
      parsedParams.data.id,
      parsedBody.data,
    );
    return ok(res, 'Gallery photo updated successfully', item);
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const parsed = galleryIdSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid gallery item id',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }
    await photoGalleryService.remove(parsed.data.id);
    return noContent(res);
  }),
};
