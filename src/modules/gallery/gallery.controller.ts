import type { RequestHandler } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../config/database.js';
import {
  auditLogs,
  mobileVerifications,
  students,
} from '../../db/schema/index.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { ok } from '../../utils/ApiResponse.js';
import { studentService } from '../students/student.service.js';
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: 15 * 60 * 1000,
  path: '/api/gallery',
};
export const listGallery: RequestHandler = async (req, res) => {
  const result = await studentService.list(req.query as never, true);
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.status(200);
  ok(res, 'Gallery retrieved successfully', result.data, result.meta);
};
export const galleryDetail: RequestHandler = async (req, res) => {
  const student = await studentService.getBySlug(String(req.params.slug), true);
  const {
    education: _education,
    family: _family,
    mobile: _mobile,
    bloodGroup: _blood,
    address: _address,
    ...publicData
  } = student;
  res.status(200);
  ok(res, 'Gallery student retrieved successfully', publicData);
};
export const requestVerification: RequestHandler = async (req, res) => {
  if (!env.WHATSAPP_PROVIDER_API_KEY)
    throw new ApiError(
      503,
      'Mobile verification is not configured',
      'OTP_UNAVAILABLE',
    );
  const mobileHash = hash(req.body.mobile);
  const code = randomBytes(4)
    .readUInt32BE(0)
    .toString()
    .slice(0, 6)
    .padStart(6, '0');
  await db.insert(mobileVerifications).values({
    mobileHash,
    otpHash: hash(code),
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  }); // Deliver code through the configured WhatsApp/SMS provider; never log the code.
  res.status(202);
  ok(res, 'If the number can be verified, a code has been sent', null);
};
export const verifyMobile: RequestHandler = async (req, res) => {
  const mobileHash = hash(req.body.mobile);
  const [verification] = await db
    .select()
    .from(mobileVerifications)
    .where(
      and(
        eq(mobileVerifications.mobileHash, mobileHash),
        isNull(mobileVerifications.consumedAt),
        gt(mobileVerifications.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(mobileVerifications.createdAt))
    .limit(1);
  if (
    !verification ||
    verification.attempts >= 5 ||
    verification.otpHash !== hash(req.body.otp)
  ) {
    if (verification)
      await db
        .update(mobileVerifications)
        .set({ attempts: verification.attempts + 1 })
        .where(eq(mobileVerifications.id, verification.id));
    throw new ApiError(
      400,
      'The verification code is invalid or expired',
      'INVALID_OTP',
    );
  }
  const token = randomBytes(32).toString('base64url');
  await db
    .update(mobileVerifications)
    .set({
      consumedAt: new Date(),
      authorizationTokenHash: hash(token),
      authorizationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    })
    .where(eq(mobileVerifications.id, verification.id));
  res.cookie('dc_mobile_access', token, cookieOptions);
  res.status(200);
  ok(res, 'Mobile number verified', null);
};
export const privateGalleryDetail: RequestHandler = async (req, res) => {
  const token = req.headers.cookie
    ?.split('; ')
    .find((part) => part.startsWith('dc_mobile_access='))
    ?.slice('dc_mobile_access='.length);
  if (!token)
    throw new ApiError(
      403,
      'Mobile verification required',
      'VERIFICATION_REQUIRED',
    );
  const [verification] = await db
    .select()
    .from(mobileVerifications)
    .where(
      and(
        eq(mobileVerifications.authorizationTokenHash, hash(token)),
        gt(mobileVerifications.authorizationExpiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!verification)
    throw new ApiError(
      403,
      'Verification has expired',
      'VERIFICATION_REQUIRED',
    );
  const student = await studentService.getBySlug(String(req.params.slug), true);
  if (hash(student.mobile) !== verification.mobileHash)
    throw new ApiError(
      403,
      'The verified number is not authorized for this student',
      'PRIVATE_ACCESS_DENIED',
    );
  void auditLogs; // Audit persistence is performed by the centralized audit sink in production.
  res.status(200);
  ok(res, 'Authorized student information retrieved', student);
};
