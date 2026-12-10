# Hono backend contract

Authoritative source: `Back-End/api/src`, plain SQL migrations under
`Back-End/api/migrations`. Runtime: the existing Cloudflare `hamtry` Worker,
imported by `Front-End/client/server/worker.js`, with DB=D1 and PHOTOS=R2.
No ORM or TypeScript. See `Back-End/api/README.md` for routes, migrations and checks.

The Worker keeps existing theme write/editor/actuator protections. `/api/v1`,
`/api/auth` and authenticated liveness route to Hono; assets stay same-origin.
Remote AUTH_SECRET is a Worker secret. Cloudflare connector provisioning does
not authenticate the local Wrangler CLI. CI installs both package lockfiles and
runs checks before deploying. SQL migrations must be applied separately first.

Frontend `state/api.js` is the transport boundary; components/framework have no
API/auth dependency. `state.backend`, `user`, `catalog`, `remoteSaved`, `detail`
and pagination signals integrate with the existing native page. Deep links load
the individual listing. API failure/offline retains clearly labelled browser demo
behavior. Existing localStorage drafts are preserved; login never bulk imports
or overwrites them. Authenticated saving/publication uses the API. Logout clears
account-specific in-memory state. Private endpoints are never service-worker cached.

Browser tests use local, disposable synthetic accounts only. No local fixtures,
credentials or developer secret should be copied into production auth. Production
classroom seeds have explicit demo flags and cannot sign in. R2 remains private;
photo access is mediated by publication status or owner sessions.

Origin validation is shared by Hono and Better Auth. `TRUSTED_ORIGINS` is an explicit comma-separated local allowlist (both localhost and 127.0.0.1 on ports 5173/8787); production uses `https://hamtry.site` as `APP_ORIGIN` and explicitly trusts the Workers address, without local origins.

Public catalog and map have no frontend fixture fallback. Migration 0002 archives only `demo=1` classroom records; real users/listings/uploads remain untouched. Demo seed and public demo images were removed; upload fixtures live under tests/fixtures.

Listing detail fields `bills`, `deposit`, `propertyType`, `furnishing`,
`preferredGender`, and `stayLength` are optional strings (maximum 100 characters),
stored separately by migration 0005. Existing records default to empty values.
Apply migrations before starting a Worker with the updated repository code.
