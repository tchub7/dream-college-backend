# Dream College API

TypeScript/Express API for the student management system and privacy-preserving placement gallery. It uses PostgreSQL + Drizzle, Zod at the request boundary, Better Auth for account sessions, and service-owned transactional writes.

## Run

Copy `.env.example` to `.env`, provide a PostgreSQL URL and a 32+ character Better Auth secret, then run:

```sh
npm install
npm run db:migrate
npm run dev
```

Commands: `npm run typecheck`, `npm run build`, `npm test`, `npm run db:generate`, and `npm run db:studio`.

## API

Public endpoints are under `/api/gallery`: `GET /`, `GET /:slug`, `POST /verification/request`, `POST /verification/verify`, and `GET /:slug/private`. Public responses intentionally exclude mobile, address, family, blood group, and education. Private detail requires the short-lived HttpOnly verification cookie and only succeeds if the verified mobile hash equals that student's stored mobile hash.

Administrative student endpoints are under `/api/students`: list/create, get/update/delete by id, restore, permanent delete (super admin), and publication status. They require Better Auth session authentication and server-side `ADMIN` or `SUPER_ADMIN` role checks.

Better Auth is mounted at `/api/auth/*`. Configure Google/Facebook credentials to enable those providers. Instagram is not represented as a built-in provider; add it only through a compliant Generic OAuth configuration. SMS/WhatsApp delivery must be connected to a provider using `WHATSAPP_PROVIDER_API_KEY`; until then OTP requests intentionally return 503 and never generate a usable code.

## Security

Helmet, strict credentialed CORS, size-limited JSON parsing, global rate limiting, HttpOnly/SameSite secure-production cookies, Zod strict objects, redacted structured logs, parameterized Drizzle operations, RBAC, soft deletion, and opaque OTP failure responses are enabled. OTP values are hash-only, expire in five minutes, have five attempts, and verification grants a 15-minute student-bound authorization.

## Frontend query keys

Use query keys such as `["gallery", filters]`, `["student", id]`, and `["students", filters]`. After create/update/delete, invalidate the applicable `students` and `gallery` keys. Mutations call the REST endpoints above; TanStack Query is intentionally not embedded in this backend.
