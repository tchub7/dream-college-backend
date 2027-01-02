import { HTTP_STATUS } from '../../constants/httpStatus.js';
import type {
  GalleryCategory,
  GalleryItemRecord,
} from '../../db/schema/gallery/gallery.schema.js';
import { ApiError } from '../../utils/ApiError.js';
import { photoGalleryRepository } from './photoGallery.repository.js';
import type {
  CreateGalleryItemInput,
  UpdateGalleryItemInput,
} from './photoGallery.validation.js';

export const photoGalleryService = {
  listPublic(filters: {
    search?: string | undefined;
    category?: GalleryCategory | undefined;
  }): Promise<GalleryItemRecord[]> {
    return photoGalleryRepository.listPublic(filters);
  },

  listAdmin(filters: {
    search?: string | undefined;
    category?: GalleryCategory | undefined;
  }): Promise<GalleryItemRecord[]> {
    return photoGalleryRepository.listAdmin(filters);
  },

  create(
    input: CreateGalleryItemInput,
    actorId: string | null,
  ): Promise<GalleryItemRecord> {
    return photoGalleryRepository.create({
      title: input.title,
      caption: input.caption ?? null,
      category: input.category,
      imageUrl: input.imageUrl,
      storageId: input.storageId ?? null,
      altText: input.altText ?? input.title,
      eventDate: input.eventDate ?? null,
      isFeatured: input.isFeatured,
      isPublished: input.isPublished,
      sortOrder: input.sortOrder,
      createdBy: actorId,
    });
  },

  async update(
    id: string,
    input: UpdateGalleryItemInput,
  ): Promise<GalleryItemRecord> {
    const patch = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.caption !== undefined ? { caption: input.caption } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.storageId !== undefined ? { storageId: input.storageId } : {}),
      ...(input.altText !== undefined ? { altText: input.altText } : {}),
      ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
      ...(input.isFeatured !== undefined
        ? { isFeatured: input.isFeatured }
        : {}),
      ...(input.isPublished !== undefined
        ? { isPublished: input.isPublished }
        : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    };

    const updated = await photoGalleryRepository.update(id, patch);
    if (!updated) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Gallery photo not found',
        'NOT_FOUND',
      );
    }
    return updated;
  },

  async remove(id: string): Promise<void> {
    const deleted = await photoGalleryRepository.remove(id);
    if (!deleted) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Gallery photo not found',
        'NOT_FOUND',
      );
    }
  },
};
