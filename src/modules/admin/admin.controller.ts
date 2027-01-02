import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { created, noContent, ok } from '../../utils/ApiResponse.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  createAdminUser,
  getAdminUploads,
  getAdminUser,
  getDashboardOverview,
  listAdminUsers,
  updateAdminUser,
} from './admin.service.js';
import {
  adminUserIdSchema,
  createAdminUserSchema,
  listUsersQuerySchema,
  updateAdminUserSchema,
  uploadIdSchema,
} from './admin.validation.js';
import { deleteStoredFile, getUploadLimit, uploadStoredFile } from './uploads.service.js';

export const adminController = {
  overview: asyncHandler(async (_req: Request, res: Response) => {
    return ok(res, 'Admin overview fetched successfully', await getDashboardOverview());
  }),

  listUsers: asyncHandler(async (req: Request, res: Response) => {
    const parsed = listUsersQuerySchema.safeParse(req.query);
    if (!parsed.success) throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', 'VALIDATION_ERROR', parsed.error.issues);
    const data = await listAdminUsers(parsed.data);
    return ok(res, 'Users fetched successfully', data, {
      page: data.page,
      pageSize: data.pageSize,
      total: data.total,
      totalPages: data.totalPages,
    });
  }),

  getUser: asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminUserIdSchema.safeParse(req.params);
    if (!parsed.success) throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', 'VALIDATION_ERROR', parsed.error.issues);
    return ok(res, 'User fetched successfully', await getAdminUser(parsed.data.id));
  }),

  createUser: asyncHandler(async (req: Request, res: Response) => {
    const parsed = createAdminUserSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', 'VALIDATION_ERROR', parsed.error.issues);
    const actorRole = req.authUser?.role;
    if (!actorRole) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required', 'UNAUTHENTICATED');
    if (parsed.data.role === 'SUPER_ADMIN' && actorRole !== 'SUPER_ADMIN') {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Only a super administrator can assign the super admin role', 'FORBIDDEN');
    }
    return created(res, 'User created successfully', await createAdminUser(parsed.data));
  }),

  updateUser: asyncHandler(async (req: Request, res: Response) => {
    const parsedParams = adminUserIdSchema.safeParse(req.params);
    if (!parsedParams.success) throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', 'VALIDATION_ERROR', parsedParams.error.issues);
    const parsedBody = updateAdminUserSchema.safeParse(req.body);
    if (!parsedBody.success) throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', 'VALIDATION_ERROR', parsedBody.error.issues);
    const actor = req.authUser;
    if (!actor) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required', 'UNAUTHENTICATED');
    return ok(
      res,
      'User updated successfully',
      await updateAdminUser(parsedParams.data.id, actor, parsedBody.data),
    );
  }),

  listUploads: asyncHandler(async (_req: Request, res: Response) => {
    return ok(res, 'Media library fetched successfully', await getAdminUploads());
  }),

  upload: asyncHandler(async (req: Request, res: Response) => {
    const declaredLength = Number(req.header('content-length') ?? 0);
    const maxRequestBytes = getUploadLimit() + 1024 * 1024;
    if (declaredLength > maxRequestBytes) {
      throw new ApiError(HTTP_STATUS.PAYLOAD_TOO_LARGE, 'Files must be 20 MB or smaller', 'VALIDATION_ERROR');
    }

    const multipartType = req.header('content-type') ?? '';
    if (!multipartType.toLowerCase().startsWith('multipart/form-data;')) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Upload must use multipart/form-data', 'VALIDATION_ERROR');
    }
    const bytes = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let byteLength = 0;
      let settled = false;

      const fail = (err: ApiError): void => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      req.on('data', (part: unknown) => {
        if (settled) return;
        let chunk: Buffer;
        if (typeof part === 'string') {
          chunk = Buffer.from(part);
        } else if (part instanceof Uint8Array) {
          chunk = Buffer.from(part.buffer, part.byteOffset, part.byteLength);
        } else {
          fail(new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid upload payload', 'VALIDATION_ERROR'));
          return;
        }
        byteLength += chunk.byteLength;
        if (byteLength > maxRequestBytes) {
          fail(new ApiError(HTTP_STATUS.PAYLOAD_TOO_LARGE, 'Files must be 20 MB or smaller', 'VALIDATION_ERROR'));
          return;
        }
        chunks.push(chunk);
      });

      req.on('end', () => {
        if (settled) return;
        settled = true;
        resolve(Buffer.concat(chunks));
      });

      req.on('aborted', () => {
        fail(new ApiError(HTTP_STATUS.BAD_REQUEST, 'Upload was interrupted', 'VALIDATION_ERROR'));
      });

      req.on('error', () => {
        fail(new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid upload stream', 'VALIDATION_ERROR'));
      });
    });
    let form: FormData;
    try {
      const parsedRequest = new globalThis.Request('https://admin-upload.invalid', {
        method: 'POST',
        headers: { 'content-type': multipartType },
        body: new Uint8Array(bytes),
      });
      form = await parsedRequest.formData();
    } catch {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid multipart upload body', 'VALIDATION_ERROR');
    }
    const files = form.getAll('file');
    const file = files[0];
    if (files.length !== 1 || file === undefined || typeof file === 'string') {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Provide exactly one file', 'VALIDATION_ERROR');
    }
    if (file.size > getUploadLimit()) {
      throw new ApiError(HTTP_STATUS.PAYLOAD_TOO_LARGE, 'Files must be 20 MB or smaller', 'VALIDATION_ERROR');
    }
    const fileBytes = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadStoredFile(fileBytes, file.name, file.type.toLowerCase());
    return created(res, 'File uploaded successfully', uploaded);
  }),

  deleteUpload: asyncHandler(async (req: Request, res: Response) => {
    const parsed = uploadIdSchema.safeParse({ id: req.params.id });
    if (!parsed.success) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid file id', 'VALIDATION_ERROR', parsed.error.issues);
    }
    await deleteStoredFile(parsed.data.id);
    return noContent(res);
  }),
};
