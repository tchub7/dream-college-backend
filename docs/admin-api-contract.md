# Admin API contract

All endpoints below are mounted at `/api/v1/admin` and require a Better Auth session plus the `ADMIN` or `SUPER_ADMIN` role. The API client sends the session cookie with credentials included.

Successful responses use the existing envelope:

```json
{ "success": true, "message": "...", "data": {}, "meta": null }
```

Errors use `{ "success": false, "message": "...", "errors": [], "code": "..." }`.

## Dashboard

- `GET /overview` returns `stats.totalUsers`, `stats.activeUsers`, `stats.newSignups7d`, `stats.totalUploads`, and `latestRegistrations`.

## Users

- `GET /users?page=1&pageSize=10&search=&role=USER|ADMIN|SUPER_ADMIN&isActive=true|false` returns `{ items, page, pageSize, total, totalPages }`.
- `POST /users` accepts `{ name, email, password, role, mobile }`. `mobile` may be `null`. The password is handed to Better Auth for hashing.
- `GET /users/:id` returns a safe user DTO.
- `PATCH /users/:id` accepts `{ role }`, `{ isActive }`, or both. A signed-in administrator cannot demote or deactivate their own account. Only a super administrator can assign or manage a super administrator account.

The user DTO is `{ id, name, email, mobile, role, isActive, emailVerified, mobileVerified, createdAt, updatedAt }`.

## Media

- `GET /uploads` returns `{ items, total }` with each item shaped as `{ id, name, url, contentType, size, uploadedAt }`.
- `POST /uploads` accepts `multipart/form-data` with one `file` field. Supported types are JPEG, PNG, WebP, and PDF; maximum size is 20 MB.
- `DELETE /uploads/:id` removes the object and returns `204 No Content`.

Media uses a Supabase Storage bucket. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `SUPABASE_STORAGE_BUCKET` in the backend environment. Keep the service role key on the backend only. The default bucket name is `admin-media`; make that bucket public if the returned `url` values should be directly viewable and copyable. Storage configuration is optional for the rest of the admin API; upload and library calls return `STORAGE_UNAVAILABLE` until it is configured.
