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

`deposit` remains a free-text detail. Structured costs use nullable `depositAmount`
(integer, 0–100000000, stored as `deposit_amount`) and `utilities`
(`included`, `excluded`, `partial`, `negotiable`). Migration 0010 adds those
separate columns; it must not add another `deposit` column. Create/update bind
both representations independently. The native detail view uses its existing
terms rows, falling back to structured costs when the text fields are empty.

## Login and search preferences

The local API entry explicitly enables a development phone adapter at
POST /api/dev/verify. It accepts a nonempty local phone input and any six-digit development code. It uses Better Auth cookie sessions with a synthetic internal
email to fit the existing identity schema. The production API never registers
this route. With VERIFY_MN_API_KEY configured, Better Auth phone login sends otp.login through Verify.mn Notify; the browser never receives the key.

GET/PUT /api/v1/me/search-preferences persist the current account's search intent,
districts, minimum and maximum monthly rent and matching notification opt-in.
The background Worker generates matching-listing alerts for opted-in searches.

The login dialog accepts only a phone number. It opens a centered confirmation
screen with one six-digit input (paste/autofill and automatic submit), back, and
an option to use another number. Email/password controls are hidden in this modal.
Live resend sends a new code after a one-minute cooldown; without credentials,
only the explicitly labeled local adapter accepts development codes. Native dialog focus
trapping, Escape and backdrop dismissal are preserved. The modal uses shared
design tokens and Hamtry branding. The main navigation opens the profile screen for seekers and the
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

## Workspace UI

The shared profile/security/chat workspace has an icon rail that expands on hover,
keyboard focus, or its touch toggle. `#calendar` shows accepted appointments from
`GET /api/v1/chats/meetings`; accepting a development preview proposal adds only a
labelled, in-memory preview appointment. Navbar/sidebar/dashboard notification
badges share the existing notifications API and reset on account changes.

Chat uses one directional identity-sharing prompt. The listing owner (roommate
seeker) sees the room seeker's name immediately. The room seeker sees a masked
owner identity until the API supplies `identity_shared=true`. The owner is asked
«Хувийн мэдээллээ хуваалцах уу? (Профайл зураг, нэр)» with green approve and red
decline icon buttons. Sharing is optional and does not gate the composer. The
local choice is a per-account sessionStorage UI prototype, separate from any server approval.
Approval removes the prompt entirely. Declined conversations remain in the
Requests filter and can be reopened there; declining does not erase history.
Message bubbles do not render sent hour/minute; day separators and meeting
appointment times remain, while list previews show today/date only.
These controls do not enforce consent on the server, and no such privacy claim
should be made. Photo and file attachments are in-memory UI previews, never uploaded or
sent to other users. The composer exposes photo and meeting actions, plus a
three-item menu for files, a disabled future contract feature, and listing
details. Meeting cards show date/time and optional location (stored using the
existing meeting note field). The profile rail label is «Хувийн мэдээлэл»; search
preferences live in a dedicated card inside the personal-information panel. Real text messages, meeting proposals/decisions and realtime
chat retain their existing API paths. Preview state resets when accounts change.

The meeting picker has Exact/Flexible tabs, two browsable months on desktop and
stacked months on mobile. Exact proposals use the existing meeting endpoint;
date tolerance is included in the note. Flexible proposals are text messages
describing selected months/day preferences and optional location. They do not
create a scheduled/calendar event until a precise appointment is agreed.

## Personal-information layout

`profile-screen.js` uses a large avatar column beside introduction, icon-led
highlights and interest chips. Desktop highlights use two columns; narrow layouts
stack. Existing name, bio and occupation editors retain PATCH /api/v1/me and
inline save/cancel controls. `profile-details.js` defines optional extra fields
and 16 interests (up to five selected). Extras and the resized WebP avatar are
validated and stored per account in localStorage; the UI labels this browser-only
storage. No extra profile fields or avatar are sent to the backend or exposed to
other users. Cancel dismisses unsaved interest choices. Account changes reload
only that account's extras and close the picker. Search preferences now live in the notifications screen.


## Notification center

`#notifications` is a workspace screen; the navbar bell opens a native popover
using the same feed and unread count. Search preferences moved here from profile.
Category editors progressively reveal opt-in in-app, browser and email channels.
Existing message/inquiry/publication preferences use the activity API. Email is
available only with a real verified address and configured mailer; browser push
requires its configured key. No notification permission is requested on load.
One-hour accepted-meeting reminders and matching-listing alerts now originate on
server cron/Queue, even when the page is closed. All five category preferences,
read state and feed items persist in D1. Matching also requires search opt-in;
districts, price, query words, conditions and pets are checked. Existing listing
owners do not receive their own matches. First saved preferences do not backfill
older publications. Reminder IDs deduplicate by meeting and participant.
Cancelled/expired meetings and withdrawn/opted-out listings are suppressed before delivery.

`VERIFY_MN_API_KEY` enables `/api/auth/phone-number/send-otp` and `/verify`.
Canonical eight-digit numbers are unique; Better Auth creates real sessions and
phone-only accounts with internal temporary emails. Codes last five minutes,
allow five attempts, and are HMAC protected and atomically consumed in D1.
The existing library's transient verification row is not trusted for redemption.
The SMS API accepts queued delivery; this does not prove handset receipt.

Migrations 0012/0013 add phone columns/challenges and extend notification kinds.
0013 backs up and restores notifications, preferences, outbox and delivery keys
before replacing their CHECK constraints; never drop the outbox alone because
its child delivery tables cascade. Migration tests exercise populated tables with
foreign keys enabled. Apply migrations before private Workers and frontend.

For local background scheduling, run `npm run notifications:dev` in the client.
It uses local D1/Queue on port 8788 and ticks cron every minute; Ctrl-C stops it.
`ACTIVITY_MAILER` remains supported. Alternatively configure `ACTIVITY_EMAIL`
(Cloudflare send_email binding) and `ACTIVITY_EMAIL_FROM` on background, with
`APP_ORIGIN`, then enable `ACTIVITY_MAILER_ENABLED=true` on core only after
recipient access is available. Email is generic and only sent to verified account
addresses. Direct Cloudflare sending is at-least-once: a crash after send and
before its delivery marker can duplicate mail. A deduplicating private mailer
can provide stronger retry semantics. Current account permits verified recipients
only; general email must stay disabled until that provider restriction is lifted.

Provider transports use `redirect: manual` and reject non-success statuses.
The pinned Worker compatibility date does not enable `fetch_redirect_error`;
using `redirect: error` there throws before any network request. The frontend
Worker-runtime regression test loads the real Verify transport and checks both
request construction and redirect rejection without making external requests.
Phone provider failures map to VERIFICATION_UNAVAILABLE (503); cooldowns remain
AUTH_RATE_LIMIT (429). Logs include only HTTP status and an allowlisted provider
error code, never the SMS body, recipient, key or provider error message.
