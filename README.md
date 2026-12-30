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

### Admin setup and JSON import

Set `INITIAL_SUPER_ADMIN_EMAIL` in the server environment. Register and verify that exact email with Better Auth, then call `POST /api/v1/auth/bootstrap-super-admin` with `{ "email": "..." }` once. The endpoint can bootstrap only the configured address and closes after a super admin exists. A super admin can list admins with `GET /api/v1/admins` and promote/demote registered users with `PATCH /api/v1/admins/:id/role` and `{ "role": "ADMIN" }` or `{ "role": "USER" }`. New registrations always receive `USER`.

Admins can send the nested student object shown by the gallery API to `POST /api/v1/students/import`. Keep `force.id`, `job.id`, and `address.village.id` as IDs of existing catalog records; the server uses those foreign keys and persists student, address, education, and family rows transactionally. Send only the writable fields (`studentCode`, `fullName`, `slug`, `avatarUrl`, `mobile`, `bloodGroup`, `force`, `job`, `address`, `education`, `family`, optional `status`, and optional `featured`). IDs/timestamps in the example response are generated/read-only; `force.id`/`job.id`/village hierarchy records must first exist in the database. The existing normalized `POST /api/v1/students` input is also supported.

Better Auth is mounted at `/api/auth/*`. Configure Google/Facebook credentials to enable those providers. Instagram is not represented as a built-in provider; add it only through a compliant Generic OAuth configuration. SMS/WhatsApp delivery must be connected to a provider using `WHATSAPP_PROVIDER_API_KEY`; until then OTP requests intentionally return 503 and never generate a usable code.

## Security

Helmet, strict credentialed CORS, size-limited JSON parsing, global rate limiting, HttpOnly/SameSite secure-production cookies, Zod strict objects, redacted structured logs, parameterized Drizzle operations, RBAC, soft deletion, and opaque OTP failure responses are enabled. OTP values are hash-only, expire in five minutes, have five attempts, and verification grants a 15-minute student-bound authorization.

## Frontend query keys

Use query keys such as `["gallery", filters]`, `["student", id]`, and `["students", filters]`. After create/update/delete, invalidate the applicable `students` and `gallery` keys. Mutations call the REST endpoints above; TanStack Query is intentionally not embedded in this backend.

## Schema layout and migration review

Location CSV/JSON import script and example dry-run command are documented in the [Telugu database schema guide](docs/database-schema-guide-te.md).

తెలుగులో schema tables, relationships, indexes, live DB differences, and migration safety వివరాలు: [Database schema guide](docs/database-schema-guide-te.md).

Table definitions are split by domain under `src/db/schema/`; `src/db/schema/index.ts` is the central schema export and `src/db/index.ts` is a compatibility export only. The schema preserves the live PostgreSQL `user` auth table separately from the new application profile table `users`. Existing `jobs` and `addresses` remain mapped while normalized `service_roles` and `student_addresses` are introduced additively.

The live database stores `students.blood_group` as `varchar`, so it remains `varchar` until a value audit and explicit conversion plan exists. Location IDs are UUIDs in the live database, and village-to-district is derived through its mandal; the schema preserves both facts instead of applying the pasted text-ID/duplicate-parent assumptions.

The current worktree has no usable Drizzle migration journal. `npm run db:generate` consequently generated a fresh baseline at `src/db/migrations/0000_unusual_sasquatch.sql` containing `CREATE TABLE` statements for live tables; do not apply it to the live DB. The focused location source-key SQL draft is `docs/migrations/location-import-uuid-mapping.sql`; broader schema changes are in `docs/migrations/schema-additions-review.sql`. Restore/reconcile the original migration chain and test the applicable draft against a staging clone before applying a production migration. No migration was run.
