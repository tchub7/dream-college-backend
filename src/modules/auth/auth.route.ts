import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { TIME } from '../../constants/time.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authController } from './auth.controller.js';

const consentWriteLimiter = rateLimit({
  windowMs: TIME.FIFTEEN_MINUTES,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export const authMetaRouter = Router();

authMetaRouter.get('/capabilities', authController.capabilities);
authMetaRouter.post(
  '/consent/acknowledge',
  consentWriteLimiter,
  authController.acknowledgeConsent,
);
authMetaRouter.get('/consent/status', requireAuth, authController.consentStatus);
authMetaRouter.post(
  '/consent',
  requireAuth,
  consentWriteLimiter,
  authController.saveConsent,
);
authMetaRouter.get(
  '/verification/status',
  requireAuth,
  authController.verificationStatus,
);
authMetaRouter.patch(
  '/mobile',
  requireAuth,
  consentWriteLimiter,
  authController.updateMobile,
);
