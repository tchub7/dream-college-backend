import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './config/auth.js';
import { env } from './config/env.js';
import {
  authEndpointRateLimiter,
  otpSendRateLimiter,
  requireAuthConsentCookie,
} from './middlewares/authConsent.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { TIME } from './constants/time.js';
import { HTTP_STATUS } from './constants/httpStatus.js';
import apiRouter from './routes/apiRouter.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedCorsOrigin = env.CORS_ORIGIN.replace(/\/+$/, '');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: allowedCorsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS'],
  }),
);

// 1. Better Auth handler: AFTER cors/helmet, BEFORE express.json() & global rateLimit()
app.post('/api/auth/email-otp/send-verification-otp', otpSendRateLimiter);
app.use('/api/auth', authEndpointRateLimiter, requireAuthConsentCookie);
app.all('/api/auth/{*authSegments}', toNodeHandler(auth));

// 2. Body parser & global rate limiter
app.use(express.json({ limit: '100kb' }));
app.use(
  rateLimit({
    windowMs: TIME.FIFTEEN_MINUTES,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }),
);

// routes
app.get('/', (_req, res) =>
  res.status(HTTP_STATUS.OK).json({ success: true, data: { status: 'ok' } }),
);
app.get('/health', (_req, res) =>
  res
    .status(HTTP_STATUS.OK)
    .json({ success: true, data: { status: 'health ok' } }),
);

app.use('/api/v1', apiRouter);

// 3. App-level error boundary (keep here)
app.use(errorMiddleware);
