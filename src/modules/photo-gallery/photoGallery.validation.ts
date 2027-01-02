import { z } from 'zod';
import { galleryCategoryEnum } from '../../db/schema/gallery/gallery.schema.js';

const imageUrlSchema = z
  .string()
  .trim()
  .min(1, 'Image URL is required.')
  .refine(
    (value) =>
      value.startsWith('https://') ||
      value.startsWith('http://') ||
      value.startsWith('/'),
    'Image URL must start with https://, http://, or /',
  );

const optionalTextSchema = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const createGalleryItemSchema = z.object({
  title: z.string().trim().min(2, 'Enter a photo title.').max(180),
  caption: optionalTextSchema(600),
  category: z.enum(galleryCategoryEnum.enumValues).default('CAMPUS'),
  imageUrl: imageUrlSchema,
  storageId: optionalTextSchema(300),
  altText: optionalTextSchema(240),
  eventDate: optionalTextSchema(60),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});

export const updateGalleryItemSchema = createGalleryItemSchema.partial();

export const galleryListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.enum(galleryCategoryEnum.enumValues).optional(),
  includeUnpublished: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const galleryIdSchema = z.object({
  id: z.string().uuid('Invalid gallery item id'),
});

export type CreateGalleryItemInput = z.infer<typeof createGalleryItemSchema>;
export type UpdateGalleryItemInput = z.infer<typeof updateGalleryItemSchema>;
