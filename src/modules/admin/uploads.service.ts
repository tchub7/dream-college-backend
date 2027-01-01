import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const allowedContentTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const maxUploadBytes = 20 * 1024 * 1024;

type SupabaseObject = {
  name: string;
  created_at?: string;
  updated_at?: string;
  metadata?: {
    mimetype?: string;
    size?: number | string;
  } | null;
};

export type StoredUpload = {
  id: string;
  name: string;
  url: string;
  contentType: string;
  size: number;
  uploadedAt: Date;
};

function configuration(): { url: string; key: string; bucket: string } {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ApiError(503, 'Media storage is not configured', 'STORAGE_UNAVAILABLE');
  }
  return {
    url: env.SUPABASE_URL.replace(/\/+$/, ''),
    key: env.SUPABASE_SERVICE_ROLE_KEY,
    bucket: env.SUPABASE_STORAGE_BUCKET,
  };
}

function storageHeaders(key: string, contentType?: string): Headers {
  const headers = new Headers({
    apikey: key,
    authorization: `Bearer ${key}`,
  });
  if (contentType) headers.set('content-type', contentType);
  return headers;
}

function publicUrl(url: string, bucket: string, path: string): string {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
}

function displayName(path: string): string {
  return path.length > 37 ? path.slice(37) : path;
}

function mediaItem(
  item: SupabaseObject,
  url: string,
  bucket: string,
): StoredUpload {
  const sizeValue = item.metadata?.size ?? 0;
  const size = typeof sizeValue === 'number' ? sizeValue : Number(sizeValue);
  const uploadedAtValue = item.created_at ? new Date(item.created_at) : new Date(0);
  return {
    id: item.name,
    name: displayName(item.name),
    url: publicUrl(url, bucket, item.name),
    contentType: item.metadata?.mimetype ?? 'application/octet-stream',
    size: Number.isFinite(size) ? size : 0,
    uploadedAt: Number.isNaN(uploadedAtValue.valueOf()) ? new Date(0) : uploadedAtValue,
  };
}

async function ensureStorageSuccess(response: Response): Promise<void> {
  if (!response.ok) {
    console.error('Supabase Storage Error:', response.status, await response.text());
    throw new ApiError(502, 'STORAGE_REQUEST_FAILED', 'Media storage request failed');
  }
}

export async function listStoredUploads(): Promise<StoredUpload[]> {
  const { url, key, bucket } = configuration();
  const response = await fetch(`${url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
    method: 'POST',
    headers: storageHeaders(key, 'application/json'),
    body: JSON.stringify({
      prefix: '',
      limit: 1000,
      offset: 0,
      sortBy: { column: 'created_at', order: 'desc' },
    }),
    cache: 'no-store',
  });
  await ensureStorageSuccess(response);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) return [];
  return data
    .filter((value): value is SupabaseObject =>
      typeof value === 'object' && value !== null && 'name' in value && typeof value.name === 'string',
    )
    .map((value) => mediaItem(value, url, bucket));
}

export async function countUploads(): Promise<number> {
  try {
    return (await listStoredUploads()).length;
  } catch {
    return 0;
  }
}

export async function uploadStoredFile(
  bytes: Uint8Array,
  originalName: string,
  contentType: string,
): Promise<StoredUpload> {
  if (!allowedContentTypes.has(contentType)) {
    throw new ApiError(400, 'Only JPG, PNG, WebP, and PDF files are supported', 'VALIDATION_ERROR');
  }
  if (bytes.byteLength === 0 || bytes.byteLength > maxUploadBytes) {
    throw new ApiError(400, 'Files must be between 1 byte and 20 MB', 'VALIDATION_ERROR');
  }

  const { url, key, bucket } = configuration();
  const safeName = originalName
    .normalize('NFKC')
    .replace(/[\\/]/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(-160) || 'upload';
  const id = `${randomUUID()}-${safeName}`;
  const objectPath = encodeURIComponent(id);
  const response = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`, {
    method: 'POST',
    headers: storageHeaders(key, contentType),
    body: new Uint8Array(bytes),
    cache: 'no-store',
  });
  await ensureStorageSuccess(response);

  return {
    id,
    name: safeName,
    url: publicUrl(url, bucket, id),
    contentType,
    size: bytes.byteLength,
    uploadedAt: new Date(),
  };
}

export async function deleteStoredFile(id: string): Promise<void> {
  const { url, key, bucket } = configuration();
  const response = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: storageHeaders(key, 'application/json'),
    body: JSON.stringify({ prefixes: [id] }),
    cache: 'no-store',
  });
  await ensureStorageSuccess(response);
}

export function getUploadLimit(): number {
  return maxUploadBytes;
}
