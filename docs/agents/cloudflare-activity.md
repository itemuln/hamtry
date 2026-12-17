# Cloudflare application topology

```mermaid
flowchart TD
  Browser["Browser and service worker"] --> Gateway["hamtry gateway and assets"]
  Gateway -->|Private binding| Core["hamtry-core Hono API"]
  Core --> DB[("D1")]
  Core --> R2["R2 media"]
  Core --> Hub["Existing per-account ChatHub Durable Object"]
  Background["hamtry-background"] --> DB
  Background --> Queue["Activity queue and dead-letter queue"]
  Queue --> Background
  Background --> Push["Browser push services"]
  Background --> Mail["Optional private mailer"]
  Core --> Providers["Private verification adapters"]
```

| Unit | Ownership | Configuration |
| --- | --- | --- |
| Gateway | Public routing, static assets, existing ChatHub namespace | `Front-End/client/wrangler.jsonc` |
| Core | Auth, profiles, listings, media, chat, verification and activity APIs | `Front-End/client/wrangler.core.jsonc` |
| Background | Cron relay, Queue processing and retention | `Front-End/client/wrangler.background.jsonc` |

Core and background have public Worker and preview URLs disabled. The existing public Worker name and Durable Object class remain stable. The core calls that namespace through a cross-script binding. Development uses a local API entry with disposable D1 and R2. Production refuses the local camera prototype at the API boundary.

## Accounts and publication

```mermaid
sequenceDiagram
  participant Browser
  participant Core
  participant D1
  Browser->>Core: Sign in
  Core->>D1: Create session
  Core-->>Browser: Secure HttpOnly cookie
  Browser->>Core: Save property draft
  Core->>D1: Persist owner draft and R2 references
  Browser->>Core: Publish
  Core->>D1: Verify active account and required approvals
  Core->>D1: Publish owned complete draft and append event
  Core-->>Browser: Published listing
```

Cookie sessions are verified against D1 on protected routes. A signed-in seeker can publish a profile without a facial approval. Starting a new chat requires the same 3-of-5 (60%) verification. Publishing a property requires an advertiser profile and at least 3 of 5 verification checks (60%: phone, email, passkey, liveness, DAN); failure returns `VERIFICATION_INCOMPLETE` and the UI opens the security screen. Chat agreements use the same threshold. `REQUIRE_DAN` is no longer read by the API. `DEMO_DAN=true` (set in `wrangler.core.jsonc` and `wrangler.local.jsonc`) records DAN as verified on the first click while no DAN provider is configured; the UI labels it as a demo and it is not a real identity check. The property transition checks approvals again in the same SQL update. Existing published listings and old conversations remain accessible under their usual ownership and membership rules.
For API clients, configure the same independent `ACCESS_TOKEN_SECRET` on gateway and core. An active cookie session
can mint a five-minute bearer token at `POST /api/v1/me/access-token`. The gateway verifies signature and claims.
Core independently verifies the linked D1 session and account. Issued access tokens cannot mint replacements.

### Verification provider contract

- `LIVENESS_PROVIDER` and `DAN_PROVIDER` are separate private Service Bindings. Configure each provider's exact hosted HTTPS origin as `LIVENESS_PROVIDER_ORIGIN` or `DAN_PROVIDER_ORIGIN`.
- Each adapter accepts `POST https://verification.internal/start` and `POST https://verification.internal/refresh` with `{ "accountId": "…" }`. Start returns `{ "url": "https://…" }`. Refresh returns the same account ID and `status` equal to `pending`, `failed`, `revoked`, or `verified`. Verified results include an integer `expiresAt` in epoch milliseconds.
- Adapters must bind the provider session to the Hamtry account and verify results from the provider independently. Hamtry stores status and expiry only. The camera prototype never writes trusted approvals.
- Enable Google with `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on core and register `https://hamtry.site/api/auth/callback/google`. Email recovery and verification use a private `AUTH_MAILER` binding, accepting `POST https://mailer.internal/account-email` and fields `kind`, `to`, and `url`. Never log callback URLs.
  An onboarded Cloudflare Email Service domain can instead use a restricted `AUTH_EMAIL` send binding and
  `AUTH_EMAIL_FROM` on core. Enable optional Cloudflare Turnstile on email signup with
  `TURNSTILE_SITE_KEY` and secret `TURNSTILE_SECRET_KEY`.
  
## Outbox and delivery

```mermaid
sequenceDiagram
  participant Core
  participant D1
  participant Background
  participant Queue
  Core->>D1: Commit state change and outbox event
  Background->>D1: Read pending IDs on cron
  Background->>Queue: Enqueue IDs
  Background->>D1: Record enqueue time
  Queue->>Background: Deliver event ID
  Background->>D1: Project once and load preferences
  Background->>Background: Send permitted channels
  Background-->>Queue: Acknowledge or retry
```

```mermaid
erDiagram
  USER ||--o{ SESSION : owns
  USER ||--o| ADVERTISER_PROFILE : activates
  USER ||--o{ IDENTITY_VERIFICATION : completes
  USER ||--o{ LISTING : owns
  LISTING ||--o{ CHAT : receives
  CHAT ||--o{ CHAT_MESSAGE : contains
  LISTING ||--o{ LISTING_ACTIVITY_DAILY : summarizes
  ACTIVITY_OUTBOX ||--o{ ACTIVITY_DELIVERY : records
  USER ||--o{ ACTIVITY_NOTIFICATION : receives
```

D1 triggers append events atomically to the write that creates them. The relay sends IDs before marking enqueue success. Repeating an enqueue is harmless because projection and the processed marker are one statement. Queue retries back off with a capped delay. A dead-letter event can be replayed by sending its ID back to the activity queue before retention expires.

A private `ACTIVITY_MAILER` binding can deliver opted-in activity emails to confirmed addresses. It receives `kind` and `to` at `POST https://notifications.internal/deliver` with `Idempotency-Key`; the adapter must deduplicate retries and apply a delivery throttle. Set `ACTIVITY_MAILER_ENABLED=true` on core when the binding is live. Choose a verified transactional sender separately from inbound forwarding. No mailbox purchase or DNS change is needed for local operation.

For Web Push, set the same public `ACTIVITY_PUSH_KEY` on core and background, plus `ACTIVITY_VAPID_PRIVATE_KEY` and `ACTIVITY_VAPID_SUBJECT` on background. The payload is empty. The service worker displays a generic notification and opens the notification screen. The private key must be a secret. Expired push endpoints are removed. Email and push default to off per category.

Analytics counts at most one signed-in view and save per account, listing, and UTC day, excludes owner activity, and counts newly created conversations as inquiries. Distinct viewers are deduplicated over the selected interval. The API supports 90-day windows. The dashboard reads summaries and the bounded viewer identities needed for distinct counts.

## Local validation and rollout

- Run `npm run api:migrate` and `npm run api:dev` from `Front-End/client`. Run `npm --prefix Back-End/api run test:integration` from the repository root while the API is listening.
- Start the local background worker with `npx wrangler dev -c wrangler.background.local.jsonc --port 8788 --test-scheduled` from `Front-End/client`. Both local Workers must use the same persistence directory. Trigger the scheduled handler with the URL printed by Wrangler.
- Apply production migrations before deploying the private Workers and public gateway. Provision the activity queue and dead-letter queue. Set the `HAMTRY_AUTH_SECRET` GitHub secret; CI installs it on core and gateway. Rotating it requires users to sign in again. Verification providers may remain unconfigured: their operations return unavailable and publication/chat approval policies remain enforced. A configured provider must include both its private binding and HTTPS origin; `REQUIRE_DAN=true` requires DAN configuration. Check signed-in publishing, chat reconnect, cron processing, and opted-in push and email against the chosen providers before production release.


### Decisions and verification

- Preserve D1 cookie sessions for browsers so revocation is immediate. Short-lived bearer access is optional for API clients. Revisit dedicated refresh credentials if an independent client without browser sessions is introduced.
- Use WebSockets for chat invalidation and REST for authorized history. No shared browser worker or SSE is required for the current one-socket-per-tab design. Revisit when connection metrics or a dedicated one-way stream justify it.
- Use cron and the outbox to buffer side effects. Publication and message writes do not depend on the delivery provider. A one-minute relay suits current reporting latency. Revisit the cadence if the user-visible notification delay becomes material.
- Use the existing dedicated photo Worker. Open `/tests/photo-benchmark.html` on the Vite development server to compare native main-thread, native Worker and WASM Worker encoding. The cold result includes Worker startup and codec loading; page heap is an optional browser estimate and does not include Worker heap. Use a target-device trace for representative memory and INP measurements.

### Realtime chat

```mermaid
sequenceDiagram
  participant Sender
  participant Core
  participant D1
  participant Hub
  participant Recipient
  Sender->>Core: POST message with idempotency key
  Core->>D1: Insert once and append activity
  Core->>Hub: Notify participants
  Hub-->>Recipient: Change signal
  Recipient->>Core: Fetch authorized history
  Recipient->>Hub: Read receipt or typing
  Hub->>D1: Recheck account, session and membership
  Hub-->>Sender: Invalidate receipts or signal typing
```

The per-account Durable Object bounds incoming frames and revalidates membership. Read receipts persist in D1 and only move forward. Typing expires on the receiving tab. Presence is queried for the selected chat and represents a valid connected tab. The persistent send path remains REST with an idempotency key.

### Threats and controls

| Threat | Control |
| --- | --- |
| Cross-account access | D1-backed sessions, owner or participant predicates, account-scoped D1 queries |
| Browser CSRF | SameSite cookie and explicit mutation Origin validation |
| Replay | Short bearer lifetime with D1 revocation, chat idempotency key, outbox processing marker |
| Forged verification | Private provider adapters, exact hosted origin and account-bound result |
| Malicious media | File limits, signature and dimension validation, opt-in public card route |
| Push data exposure | Browser push contains no user, chat or listing details |
| Queue duplicates | Atomic projection and channel-specific idempotency keys or delivery records |

### Sample photo comparison

One local browser run with the bundled 512 × 285 PNG. There were no main-thread long tasks during the first sample of each mode. The small image and single machine do not establish mobile INP or memory behavior.

| Mode | First run | Warm median | Detail size | PSNR |
| --- | ---: | ---: | ---: | ---: |
| Browser native on main thread | 38.7 ms | 32.8 ms | 16,608 B | 39.24 dB |
| Browser native in dedicated Worker | 48.9 ms | 33.4 ms | 16,608 B | 39.24 dB |
| WASM in dedicated Worker | 88.1 ms | 50.6 ms | 16,124 B | 39.17 dB |


### Phone and notification rollout

Verify.mn Notify (`https://verify.mn/en/docs/send/`) sends the existing six-digit
phone login flow. Keep VERIFY_MN_API_KEY on core only. GitHub's matching repository
secret is installed by the deployment workflow; ACTIVITY_VAPID_PRIVATE_KEY is
installed on background only. Public ACTIVITY_PUSH_KEY must match on both Workers.
Migrations 0012/0013 precede rollout. The scheduler now creates accepted-meeting
reminders, and publication processing fans out saved-search matches. All five
notification kinds share persisted preferences, projection and channel delivery.

Cloudflare Email Sending is onboarded on notify.hamtry.site. DNS is ready, but the
account currently has verified_only recipient mode. Do not advertise general email
availability until that provider restriction is lifted. The optional native
ACTIVITY_EMAIL sender is implemented; no arbitrary-email binding was enabled.
See backend.md for the separate Resend HTTP transport and Gmail SMTP alias.
Root MX records belong to Cloudflare Email Routing. Keep them when verifying the sender.
