import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import {
  CONSENT_COOKIE_MAX_AGE_SECONDS,
  CONSENT_COOKIE_NAME,
  CONSENT_REQUIRED_MESSAGE,
} from '../../constants/legal.js';
import { ApiError } from '../../utils/ApiError.js';
import { ok } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authService } from './auth.service.js';
import {
  consentPayloadSchema,
  updateMobileBodySchema,
} from './auth.validation.js';

function extractClientIp(
  forwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined,
): string | null {
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0]?.trim() || null;
  }
  return remoteAddress ?? null;
}

export const authController = {
  capabilities: (_req: Request, res: Response) => {
    return ok(
      res,
      'Authentication capabilities fetched',
      authService.getCapabilities(),
    );
  },

  acknowledgeConsent: asyncHandler(async (req: Request, res: Response) => {
    const parsed = consentPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        CONSENT_REQUIRED_MESSAGE,
        'CONSENT_REQUIRED',
        parsed.error.issues,
      );
    }

    const { token, payload } = authService.acknowledgeConsent(parsed.data);

    const isProduction = env.NODE_ENV === 'production';
    res.cookie(CONSENT_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: CONSENT_COOKIE_MAX_AGE_SECONDS * 1000,
      path: '/',
    });

    return ok(res, 'Legal consent recorded for authentication', {
      acceptedAt: payload.acceptedAt,
      termsVersion: payload.termsVersion,
      privacyPolicyVersion: payload.privacyPolicyVersion,
      expiresAt: new Date(payload.exp).toISOString(),
    });
  }),

  consentStatus: asyncHandler(async (req: Request, res: Response) => {
    const status = await authService.getConsentStatus(req.authUser!.id);
    return ok(res, 'Consent status fetched', status);
  }),

  saveConsent: asyncHandler(async (req: Request, res: Response) => {
    const parsed = consentPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        CONSENT_REQUIRED_MESSAGE,
        'CONSENT_REQUIRED',
        parsed.error.issues,
      );
    }

    const result = await authService.saveConsent(req.authUser!.id, parsed.data, {
      ipAddress: extractClientIp(
        req.headers['x-forwarded-for'],
        req.socket.remoteAddress,
      ),
      userAgent: req.headers['user-agent'] ?? null,
    });

    return ok(res, 'Consent saved successfully', result);
  }),

  verificationStatus: asyncHandler(async (req: Request, res: Response) => {
    const status = await authService.getVerificationStatus(req.authUser!.id);
    return ok(res, 'Verification status fetched', status);
  }),

  updateMobile: asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateMobileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        parsed.error.issues[0]?.message ?? 'Invalid mobile number',
        'VALIDATION_ERROR',
        parsed.error.issues,
      );
    }

    const updated = await authService.updateMobileNumber(
      req.authUser!.id,
      parsed.data.mobile,
    );
    return ok(res, 'Mobile number saved', updated);
  }),
};
