import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  CONSENT_REQUIRED_MESSAGE,
  CURRENT_PRIVACY_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
} from '../constants/legal.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { TIME } from '../constants/time.js';
import { readVerifiedConsentFromHeaders } from '../utils/legalConsent.js';

const CONSENT_REQUIRED_PATHS = new Set([
  '/sign-up/email',
  '/sign-in/social',
  '/sign-in/email-otp',
]);

export const authEndpointRateLimiter = rateLimit({
  windowMs: TIME.FIFTEEN_MINUTES,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
    code: 'RATE_LIMITED',
  },
});

export const otpSendRateLimiter = rateLimit({
  windowMs: TIME.FIFTEEN_MINUTES,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many OTP requests. Please wait before trying again.',
    code: 'OTP_RATE_LIMITED',
  },
});

export const requireAuthConsentCookie: RequestHandler = (req, res, next) => {
  if (req.method !== 'POST') return next();
  const normalizedPath = req.path.toLowerCase().replace(/\/+$/, '');
  if (!CONSENT_REQUIRED_PATHS.has(normalizedPath)) return next();

  const consent = readVerifiedConsentFromHeaders({
    cookie: req.headers.cookie,
  });

  if (!consent) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: CONSENT_REQUIRED_MESSAGE,
      code: 'CONSENT_REQUIRED',
      details: {
        requiredTermsVersion: CURRENT_TERMS_VERSION,
        requiredPrivacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      },
    });
  }

  return next();
};
