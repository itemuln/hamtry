# Hono backend contract

Authoritative source: `Back-End/api/src`, plain SQL migrations under
`Back-End/api/migrations`. Runtime: the private Cloudflare `hamtry-core` Worker, reached through the public
`hamtry` gateway Service Binding, with DB=D1 and PHOTOS=R2.
See [Cloudflare topology and activity](cloudflare-activity.md).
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

The provider dashboard lists owned room listings with an Edit action. It fills the
existing publish form from `GET /api/v1/me/listings`; submitting a preview updates
the same listing through owner-checked `PUT /api/v1/listings/:id`. Existing gallery
media stays attached. Saving as a draft removes a published listing from the public
catalog; publishing again restores it. This form does not edit gallery media.
Both the browse header and provider dashboard open the shared menu. Its Logout
action is visible only with a signed-in account and uses the profile Logout handler.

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

## Login and search preferences

The local API entry explicitly enables a development phone adapter at
POST /api/dev/verify. It accepts a nonempty local phone input and any six-digit development code. It uses Better Auth cookie sessions with a synthetic internal
email to fit the existing identity schema. The production API never registers
this route. A real Verify provider integration still requires provider access.

GET/PUT /api/v1/me/search-preferences persist the current account's search intent,
districts, minimum and maximum monthly rent and matching notification opt-in.
Saving this opt-in stores intent only. Delivery is outside this increment.

The phone tab is the default login entry. Email retains the existing password
sign-in flow. The main navigation opens the profile modal for seekers and the
existing dashboard for advertisers. Chat remains at #chat and is linked from
the profile. Additional profile data can be requested when a feature needs it.

Signed-in seekers use the hash route #profile for a dedicated account screen.
The shared workspace rail lists Profile first and Chat second. Account controls
are moved into the profile screen so session, verification and preference actions
use the existing handlers. Anonymous profile access opens the login dialog.

Profile information uses the existing PATCH /api/v1/me contract for name,
occupation and biography. Each pencil opens an inline editor with save and cancel.
Authentication email remains read-only. The profile header displays the user's
name and initial avatar. The shared workspace navigation consumes theme tokens.
