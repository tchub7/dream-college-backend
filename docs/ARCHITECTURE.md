# DREAM COLLEGE — Backend Architecture & API Documentation

> **Purpose:** Complete AI-ready reference for `dream-college-backend`. Share this file with any AI assistant or developer to explain the server pipeline, Better Auth config, consent system, database schema, module layers, and environment variables.

---

## 1. Tech Stack & Deployment

- **Runtime:** Node.js (ESM, `"type": "module"`, `.js` extensions on relative TS imports)
- **Framework:** Express `^5.3.0`
- **Language:** TypeScript `^7.1.2` (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`)
- **Auth Engine:** `better-auth` (`^1.7.31`) + `@better-auth/drizzle-adapter` (`^1.7.31`)
- **Database:** PostgreSQL (Supabase Pooler) + Drizzle ORM (`^0.45.4`) + `drizzle-kit` (`^0.31.11`)
- **Validation:** Zod `^4.6.7`
- **Security & Middleware:** `helmet`, `cors`, `express-rate-limit`, `argon2`, `pino` / `pino-http`
- **Storage:** Supabase Storage REST API (`uploads.service.ts`)
- **Email Delivery:** Resend HTTP API (`fetch`) via `email.service.ts` / `emailDelivery.ts`
- **Deployment:**
  - **Production Backend:** `https://dream-college-backend.onrender.com`
  - **Production Frontend:** `https://dream-college-frontend.vercel.app`
  - **Local Backend:** `http://localhost:4000`
  - **Local Frontend:** `http://localhost:3000`

---

## 2. Request Pipeline & Architecture

```mermaid
flowchart TD
  Client["Frontend (Vercel / localhost:3000)"] --> Helmet["helmet()"]
  Helmet --> Cors["cors({ origin: normalizedCorsOrigin, credentials: true })"]
  Cors --> AuthLimit["/api/auth rateLimit + otpSendRateLimiter + requireAuthConsentCookie"]
  AuthLimit --> BetterAuth["app.all('/api/auth/{*authSegments}', toNodeHandler(auth))"]
  Cors --> BodyParser["express.json({ limit: '100kb' }) + global rateLimit (300/15min)"]
  BodyParser --> Health["GET / , GET /health"]
  BodyParser --> ApiV1["/api/v1 (src/routes/apiRouter.ts)"]
  ApiV1 --> AuthMeta["/api/v1/auth (Consent, Capabilities, Verification, Mobile)"]
  ApiV1 --> Users["/api/v1/users (CRUD, RBAC)"]
  ApiV1 --> Admin["/api/v1/admin (ADMIN / SUPER_ADMIN only)"]
  ApiV1 --> Err["errorMiddleware (src/middlewares/error.middleware.ts)"]
  BetterAuth --> PG["PostgreSQL (Drizzle ORM)"]
  AuthMeta --> PG
  Users --> PG
  Admin --> PG
  Admin --> Storage["Supabase Storage Bucket"]
```

> **CRITICAL Ordering Rule in `src/app.ts`:**
> `toNodeHandler(auth)` MUST stay **AFTER** `helmet()` + `cors()` + `authEndpointRateLimiter` + `requireAuthConsentCookie`, and **BEFORE** `express.json()`, otherwise Better Auth cannot read the raw request stream.

---

## 3. Core Entry, Config & Middleware

| File | Responsibility |
|---|---|
| `src/server.ts` | Starts Express listener on `env.HOST:env.PORT` (`0.0.0.0:4000` default) and handles graceful `SIGTERM`/`SIGINT` shutdown. |
| `src/app.ts` | Configures `trust proxy`, disables `x-powered-by`, registers `helmet`, normalized `cors`, `/api/auth` limiters + consent middleware + Better Auth handler, JSON body parser (`100kb`), global rate limit (`300 / 15m`), `/`, `/health`, `/api/v1`, and `errorMiddleware`. |
| `src/routes/apiRouter.ts` | Mounts `/auth` (`authMetaRouter`), `/users` (`userRouter`), and `/admin` (`adminRouter`). |
| `src/config/env.ts` | Strict Zod validator for all environment variables; fails fast on startup if required keys are missing. |
| `src/config/database.ts` | Creates `pg.Pool` (SSL enabled with `rejectUnauthorized: true` in prod) and Drizzle client `db` with full schema. |
| `src/config/logger.ts` | `pino` structured logger (`pino-pretty` in dev). |
| `src/config/auth.ts` | Better Auth instance: Drizzle PG adapter, `generateId: false` (Postgres `gen_random_uuid()`), `defaultCookieAttributes` (`httpOnly: true`, `secure: isProduction`, `sameSite: isProduction ? 'none' : 'lax'`), normalized `baseURL` & `trustedOrigins`, `emailAndPassword` (`requireEmailVerification: false`), `socialProviders` (`google`, `facebook`), `account.accountLinking` (`enabled: true`, `trustedProviders: ['google', 'facebook']`), `emailOTP` plugin (`otpLength: 6`, `expiresIn: 300`, `allowedAttempts: 3`, `storeOTP: 'hashed'`, `sendVerificationOnSignUp: false`, `disableSignUp: false`), `databaseHooks` for consent enforcement & persistence + forcing `mobileVerified: false` on new accounts, `user.additionalFields` (`role`, `mobile`, `mobileVerified`, `isActive`). |
| `src/middlewares/auth.middleware.ts` | `requireAuth` validates Better Auth session via `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`, blocks deactivated users (`403 ACCOUNT_DEACTIVATED`), sets `req.authUser = { id, role }`. Also exports `requireRole`. |
| `src/middlewares/role.middleware.ts` | Standalone `requireRole(...roles)` middleware enforcing RBAC (`SUPER_ADMIN`, `ADMIN`, `USER`). |
| `src/middlewares/authConsent.middleware.ts` | `authEndpointRateLimiter` (`30 / 15m`), `otpSendRateLimiter` (`5 / 15m`), and `requireAuthConsentCookie` blocking `POST /sign-up/email`, `/sign-in/social`, `/sign-in/email-otp` unless a valid HMAC-signed `dc_legal_consent` cookie is present. |
| `src/middlewares/error.middleware.ts` | Global error boundary converting `ApiError` and `ZodError` to standardized `{ success: false, message, errors, code }` JSON; logs 5xx errors via `logger.error`. |

---

## 4. Database Schema & Migrations (`src/db/`)

### Active Tables (Single Source of Truth)
- **`src/db/schema/index.ts`**: Exports `users.schema.ts` and `auth.schema.ts`.
- **`users`** (`src/db/schema/users/users.schema.ts`):
  - `id` (`uuid`, PK, `defaultRandom()`)
  - `name` (`text`, NOT NULL)
  - `email` (`varchar(255)`, nullable, **unique index** `users_email_unique`)
  - `mobile` (`varchar(20)`, nullable, E.164 format, **non-unique index** `users_mobile_idx`, **partial unique index** `users_verified_mobile_unique` `WHERE mobile_verified = true AND mobile IS NOT NULL`)
  - `role` (`user_role` enum: `'USER' | 'ADMIN' | 'SUPER_ADMIN'`, default `'USER'`)
  - `image` (`text`, nullable)
  - `emailVerified` (`email_verified`, boolean, default `false`)
  - `mobileVerified` (`mobile_verified`, boolean, default `false`) — **single source of truth** (unverified numbers are never hard-locked to prevent account claiming!)
  - `isActive` (`is_active`, boolean, default `true`)
  - `createdAt`, `updatedAt`, `deletedAt` (`timestamptz`)
- **`session`** (`src/db/schema/auth/auth.schema.ts`): `id`, `expiresAt`, `token` (unique), `ipAddress`, `userAgent`, `userId` (FK -> `users.id` cascade), timestamps.
- **`account`** (`src/db/schema/auth/auth.schema.ts`): `id`, `accountId`, `providerId`, `userId` (FK -> `users.id` cascade), OAuth tokens, `password` (Better Auth hash), `scope`, timestamps.
- **`verification`** (`src/db/schema/auth/auth.schema.ts`): `id`, `identifier`, `value` (hashed OTP / token), `expiresAt`, timestamps.
- **`user_consents`** (`src/db/schema/auth/auth.schema.ts`):
  - `id` (`uuid`, PK)
  - `userId` (FK -> `users.id` cascade)
  - `termsAccepted`, `privacyPolicyAccepted` (boolean)
  - `acceptedAt` (`timestamptz`)
  - `termsVersion`, `privacyPolicyVersion` (`varchar(32)`)
  - `ipAddress`, `userAgent`, `source` (`'web' | 'oauth'`)
  - Unique index `user_consents_user_versions_unique` on `(userId, termsVersion, privacyPolicyVersion)`.

### Migration History (`src/db/migrations/`)
| Migration | Summary |
|---|---|
| `0000_parallel_slapstick.sql` | Initial `users` schema. |
| `0001_far_malice.sql` | Auth/user updates. |
| `0002_hard_night_nurse.sql` | Better Auth tables (`account`, `session`, `verification`), dropped `password_hash` and `verification_tokens`, added `name` & `image`. |
| `0003_add_user_consents.sql` | Added `user_consents` table + indexes + FK. |
| `0004_unified_auth_lazy_verification.sql` | Replaced `users_mobile_unique` with non-unique `users_mobile_idx`, widened `mobile` to `varchar(20)`, temporarily added `phone_number_verified` + partial unique index. |
| `0005_spicy_princess_powerful.sql` | Dropped duplicate `phone_number_verified` column (consolidated onto `mobile_verified`). |
| `0006_brainy_stepford_cuckoos.sql` | Recreated `users_verified_mobile_unique` partial unique index using `mobile_verified = true AND mobile IS NOT NULL`. |

---

## 5. Active Modules (`src/modules/`)

### A. Auth Module (`src/modules/auth/`) — Routes -> Controllers -> Services -> Repositories
Mounted at `/api/v1/auth`:
- `auth.route.ts`: Thin router + `consentWriteLimiter` (`40 / 15m`).
- `auth.controller.ts`: Handles HTTP req/res, sets `dc_legal_consent` cookie (`SameSite=None; Secure` in prod, `Lax` in dev).
- `auth.service.ts`: Business logic for provider capabilities, policy version enforcement, consent persistence, verification status, unverified mobile saving.
- `auth.repository.ts`: Drizzle queries for `user_consents` and `users` (`mobileVerified` aliased cleanly as `phoneNumberVerified` in response DTO to match frontend contract).
- `auth.validation.ts`: Zod v4 schemas (`consentPayloadSchema`, `e164MobileSchema`, `updateMobileBodySchema`).

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/v1/auth/capabilities` | Public | Returns `{ googleEnabled, facebookEnabled, emailEnabled, emailOtpEnabled, forgotPasswordEnabled, mobileVerificationEnabled, termsVersion, privacyPolicyVersion, missingIntegrations }`. |
| `POST /api/v1/auth/consent/acknowledge` | Public | Validates current policy versions and sets short-lived (15m) HMAC-SHA256 signed `HttpOnly` cookie `dc_legal_consent`. |
| `GET /api/v1/auth/consent/status` | `requireAuth` | Checks if current user accepted latest policy versions. |
| `POST /api/v1/auth/consent` | `requireAuth` | Persists re-consent into `user_consents`. |
| `GET /api/v1/auth/verification/status` | `requireAuth` | Returns user email, mobile, `emailVerified`, `phoneNumberVerified` (mapped from `mobileVerified`), and provider flags. |
| `PATCH /api/v1/auth/mobile` | `requireAuth` | Updates user's E.164 `mobile` and forces `mobileVerified: false`. |

### B. Admin Module (`src/modules/admin/`)
Mounted at `/api/v1/admin` (protected by `requireAuth` + `requireRole('ADMIN', 'SUPER_ADMIN')`). Full contract: see `docs/admin-api-contract.md`.
- `admin.route.ts`, `admin.controller.ts`, `admin.service.ts`, `admin.validation.ts`, `uploads.service.ts`.
- Endpoints: `GET /overview`, `GET /users`, `POST /users`, `GET /users/:id`, `PATCH /users/:id`, `GET /uploads`, `POST /uploads` (streamed via Node `req.on('data'|'end'|'aborted'|'error')`, max 20 MB, JPEG/PNG/WebP/PDF, uploaded to Supabase Storage as `new Uint8Array(bytes)`), `DELETE /uploads/:id`.

### C. Users Module (`src/modules/user/`)
Mounted at `/api/v1/users`:
- `users.route.ts`, `users.controller.ts`, `users.service.ts`, `users.repo.ts`, `users.validation.ts`.
- Endpoints: `POST /`, `GET /:id`, `PUT /:id`, `PATCH /:id`, `DELETE /:id` (soft delete). Uses `API_MESSAGES.USER.*` and excludes removed `passwordHash` column.

### D. Excluded / Unmounted Legacy Modules (`tsconfig.json` `exclude`)
These files exist in the repo for future work and are **not mounted** in `apiRouter.ts` and **excluded from `tsc` build** because their DB schemas (`auditLogs`, `mobileVerifications`, `students`, `leads`, `states`/`districts`/`mandals`/`villages`) are not yet present in `src/db/schema/`:
- `src/modules/gallery/**`
- `src/modules/leads/**`
- `src/scripts/import-locations.ts`
- `src/modules/students/*` (present, unmounted).

---

## 6. Services, Constants, Utils & Scripts

| File | Purpose |
|---|---|
| `src/services/email.service.ts` | Used by Better Auth `emailOTP` plugin (`sendVerificationOTP`). Logs email in `development` if `EMAIL_PROVIDER_API_KEY` is missing; calls Resend API (`https://api.resend.com/emails`) with `env.EMAIL_FROM_ADDRESS` when key is set. |
| `src/utils/emailDelivery.ts` | Exports `isEmailOtpProviderConfigured()` (checks `EMAIL_PROVIDER_API_KEY && EMAIL_FROM_ADDRESS`) and `sendEmailOtpMessage()`. |
| `src/utils/legalConsent.ts` | HMAC-SHA256 signing & `timingSafeEqual` verification of `dc_legal_consent` cookie (`node:crypto`), cookie parser, and Drizzle consent helpers. |
| `src/utils/ApiError.ts`, `ApiResponse.ts`, `asyncHandler.ts`, `extractPgError.ts`, `normalize-mobile.ts` | Shared HTTP/error/DB helpers. |
| `src/constants/legal.ts` | `CURRENT_TERMS_VERSION`, `CURRENT_PRIVACY_POLICY_VERSION` (`2027-01-01`), cookie name/TTL, validation message. |
| `src/constants/apiMessages.ts`, `httpStatus.ts`, `time.ts`, `dateFormat.ts`, `locale.ts` | Shared constants. |
| `src/scripts/seed.admin.ts` | CLI script (`npm run db:seed:admin`) to bootstrap an admin user using `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. |

---

## 7. Authentication & Consent Security Flow

```mermaid
sequenceDiagram
  participant FE as Frontend (Vercel)
  participant BE as Backend (Render)
  participant Google as Google / Facebook OAuth
  participant DB as PostgreSQL

  FE->>BE: GET /api/v1/auth/capabilities
  BE-->>FE: { googleEnabled, facebookEnabled, emailOtpEnabled, termsVersion, ... }
  Note over FE: User checks Terms & Privacy checkbox
  FE->>BE: POST /api/v1/auth/consent/acknowledge (credentials: include)
  BE-->>FE: Set-Cookie dc_legal_consent (HttpOnly, Secure, SameSite=None)
  FE->>BE: POST /api/auth/sign-in/social (provider: google|facebook)
  BE->>BE: Verify dc_legal_consent cookie
  BE-->>FE: OAuth redirect URL + state cookie (SameSite=None, Secure)
  FE->>Google: User authenticates
  Google->>BE: GET /api/auth/callback/google
  BE->>DB: Link/create user (mobileVerified=false) + persist user_consents
  BE-->>FE: Redirect to frontend + session cookie (HttpOnly, Secure, SameSite=None)
```

---

## 8. Environment Variables (Names Only — Never Commit Values)

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes (default `development`) | `development` / `test` / `production`. Controls `secure` + `sameSite: 'none'` cookies & SSL. |
| `PORT` / `HOST` | No (`4000` / `0.0.0.0`) | HTTP listen address. |
| `DATABASE_URL` | Yes | PostgreSQL connection string (Supabase pooler). |
| `BETTER_AUTH_SECRET` | Yes (min 32 chars) | Secret for Better Auth sessions & HMAC-SHA256 consent cookie signing. |
| `BETTER_AUTH_URL` | Yes | Exact backend HTTPS origin in prod (e.g. `https://dream-college-backend.onrender.com`). |
| `APP_URL` | Yes | Exact frontend origin (e.g. `https://dream-college-frontend.vercel.app`). |
| `CORS_ORIGIN` | Yes | Allowed CORS origin matching frontend (trailing `/` normalized automatically). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional | Enables Google OAuth. Callback URI: `<BETTER_AUTH_URL>/api/auth/callback/google`. |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | Optional | Enables Facebook (Meta) OAuth. |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS` | Optional | Enables Resend Email OTP & password reset delivery. |
| `WHATSAPP_PROVIDER_API_KEY` | Optional | Future SMS/WhatsApp mobile OTP verification provider. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Optional | Enables `/api/v1/admin/uploads` (default bucket: `dream-college`). Keep service role key backend-only. |
| `INITIAL_SUPER_ADMIN_EMAIL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Optional | Used by admin seed script. |

---

## 9. Important Rules for AI Assistants Modifying This Backend

1. **Always keep `.js` extensions** in relative TypeScript imports (`"moduleResolution": "NodeNext"`).
2. **Never commit `.env`** or print secret values.
3. **Never change `mobileVerified` back to a hard unique index** — only verified mobile numbers are unique via `users_verified_mobile_unique`.
4. **Keep `toNodeHandler(auth)` before `express.json()`.**
5. **Respect `exactOptionalPropertyTypes: true` and `noUncheckedIndexedAccess: true`** — run `npm run build` (`tsc`) before pushing to Render.
6. **Keep production cross-site cookies as `SameSite=None; Secure`** for Vercel <-> Render compatibility.
7. **Remember Render vs Local env separation:** `.env` only configures local dev; Render Dashboard Environment Variables configure production.
