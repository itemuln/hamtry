# Hamtry native app

Our own JavaScript signal framework and 14 native Web Components share Hamtry CSS variables.
The interactive homepage is `/`: search, filters, listing details, chat and saved choices. The component playground is `/components.html` (development only).

`/explore.html` opens the live MapLibre map in the main application, with 2D and 3D building views. See the [Explore guide](../docs/explore.md).

```sh
npm install
npm run dev
```

`npm run dev` starts the local selfie backend on port 8001, waits for its models,
then starts Vite. If the backend is already ready, it reuses that server.
Ctrl+C stops only servers started by this command. Open `/#dashboard` for Selfie check.

### Selfie backend setup

The existing local `.venv` and `.models` are reused. On a fresh checkout, run from
the repository root (Python 3.11 required):

```sh
python3.11 -m venv backend/liveness/.venv
backend/liveness/.venv/bin/python -m pip install -r backend/liveness/requirements.txt
cd backend/liveness
.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8001
```

The first backend startup downloads DeepFace models into `.models`; let it finish,
then stop it with Ctrl+C and use `npm run dev` from `frontend`.
The backend checks three JPEG images for one live face, front/turn/front movement,
and matching faces. Images stay in memory. Sessions expire after 180 seconds and
are single-use. This local demo does not verify account ownership or prevent
replay of a previously recorded sequence; it must not grant production privileges.
Camera access needs localhost or HTTPS. `npm start` serves the built frontend;
for that command, run the Python backend separately with the command above.

Theme overrides are persisted in `config/hamtry-theme.json`. The local theme endpoint and token validation are retained; the old separate theme-editor page was removed.
Stored dimensions use `rem`; generated styles scale them using the fluid `--u`
token. Layouts use relative sizing and `em` breakpoints.

```sh
npm run build
npm start
```

The built server runs at `http://127.0.0.1:4173` and reads the theme committed
with the release; theme writes are disabled. Edit with `npm run dev` or
`npm run preview`, then commit the theme file and deploy. Node 22.18+ is required.
Run `npm test` and `npm run lint` for checks.

Future pages/components load the shared theme once:

```html
<script type="module" src="/hamtry-theme.js"></script>
```

Import the local library through its public entry point:

```js
import { registerComponents, applyDefaultTheme, signal, $ } from '@hamtry/library'

applyDefaultTheme()
registerComponents()
```

This alias resolves to `src/library/index.js`; it is not a published npm package.
All fourteen native components use open Shadow DOM and shared design tokens.

- [Human guides (Mongolian)](../docs/README.md): architecture, class/lifecycle lessons, state, component examples, and theme usage.
- [Documentation](../docs/README.md): file ownership, API contracts, and validation workflow.
- [Homepage and scene guide](../docs/homepage.md): UX routes, class/signals, local data, and GPU cleanup.

Consume variables such as `var(--brand-primary)` and `var(--spacing-4)` inside
component styles, including Shadow DOM. See [the design system documentation](src/library/design-system/README.md)
for token names, component inventory, persistence configuration, and Figma status.

JavaScript ES modules live in `src/library` and `src/app`. React is used for the contract editor and analytics. Theme routes and the built server live in `server`.

See [the folder guide](../docs/folder-structure.md) and
[the UX/UI roadmap](../docs/roadmap.md) for the next steps.

## Provider documents and contract PDFs

The local `hamtry-navbar` component switches between `#dashboard`,
`#dashboard/documents`, and `#chat`. The documents section accepts
`.docx` only (up to 20 MB), checks the OOXML package, and stores documents and
edited versions in IndexedDB in the current browser.
The chat page at `#chat` reads and sends authenticated messages through the Hono
Worker and D1. Authenticated WebSocket notifications update open conversations and
the unread count, while D1 remains the source of truth. It tracks unread
conversations in this browser, and loads older messages on demand. It does not use
polling. The WebSocket uses a per-user Durable Object and reconnects after a drop.
In Vite development mode, an empty chat list shows a labeled preview.
A real conversation starts from the message button on a published listing.
Viewing proposals can be accepted or rejected by the other participant; the
status is stored in D1 and shown in the conversation.

Upload a DOCX from the drop area, then select it to edit in a dialog. The dialog
shows `name`, `living_conditions`, custom keys, and keys already in the DOCX. Fill
their values in the side panel; PDF download replaces repeated `{key}` tokens.
Empty values leave their tokens visible. Delete a saved file from its row after
confirming in a separate dialog.
Place the cursor in the contract, choose **Гарын үсэг зурах**, draw with a mouse
or finger, and add the signature. It is stored as an image in the DOCX and appears
in the exported PDF; it does not create a cryptographic PDF signature.

The editor uses the free `@docx-editor.dev/react` and `@docx-editor.dev/core`
packages. **PDF татах** exports the current editor state, including edits that
have not finished saving. Like the chat contract preview, it renders the DOCX
in an isolated browser frame and downloads an image-based PDF locally. This
works on the Cloudflare deployment without a PDF server.

The Node development server still exposes the legacy `/api/documents/pdf`
route for direct callers. That route requires Chromium and uses Puppeteer
with scripts and external requests disabled.

## Frontend entry points and configuration

- `src/pages/`: HTML entry points. Production serves `/`, `/explore.html`, and `/policy.html`; the component demo is development-only.
- `config/`: Vite, ESLint, saved theme overrides and local Cloudflare configuration.
- `src/app/features/`: feature-first atomic design; each feature owns its UI, services, models and worker logic as needed.
- `src/app/shared/`: HTTP client, formatting, coordinate/calendar utilities, icons and worker client.
- `src/app/routing/` and `src/app/state/`: hash routing, global store and persistence.
- `server/`: local HTTP server, development launchers and demo seeds, route adapters, build tools and Cloudflare Worker entries.
- `src/library/`: reusable UI, tokens and framework. React document editing is scoped to its feature.
- `public/`: static files served at their existing URLs.
- `tests/`: unit tests and test fixtures.
- `dist/`, `node_modules/` and `.wrangler/`: ignored build output, dependencies and local Worker state respectively.
- `package.json`, `package-lock.json` and `jsconfig.json`: kept at the project root for npm and editor auto-discovery.

Use the npm scripts to pick up the relocated configs automatically.

## Hono API / D1 / R2

Backend setup and API contract: [backend/api/README.md](../backend/api/README.md).
Install both package dependencies before building: `npm ci --prefix ../backend/api` from this directory, then `npm ci`.
`npm run dev` starts/reuses the local Hono Worker alongside the existing Python service and Vite. The local Worker uses `config/cloudflare/wrangler.local.jsonc`; production uses `../infrastructure/cloudflare/wrangler.jsonc`. Local secrets are generated in ignored `config/cloudflare/.dev.vars`. The local database and storage remain in `.wrangler/state`. Use `npm run api:migrate` to initialize local D1, and `npm run api:test` for backend unit tests.

### Local guest catalog

Open `/#rooms` or `/#roommates` after starting the local app. The local Worker
seeds five fictional rooms and five roommate profiles on its first request after
the D1 migrations. Guests can browse and open details immediately. The listings
are marked “Демо” and reuse sample photos.

### Local demo sign-in

With the local API running, use `npm run api:seed:demo` to create or verify
five seeker and five provider accounts in local D1 and publish one demo room per provider.
Rooms reuse the existing photo in `tests/fixtures/room.png`. Open the profile dialog
on localhost in Vite development mode and select an account below sign-in.
Production builds exclude the picker and its test credentials.

## Embedded room surroundings (Street View)

Published, non-demo room listings with valid public coordinates can open a
Street View dialog. Enable **Maps Embed API** in a Google Cloud project with
billing configured and create a browser API key restricted to Maps Embed API
and the allowed website referrers (production and local development).

For local development, create the ignored file `frontend/.env.local` with:

```dotenv
VITE_GOOGLE_MAPS_EMBED_API_KEY=your_restricted_browser_key
```

Restart Vite after changing it. In GitHub Actions, set the
`GOOGLE_MAPS_EMBED_API_KEY` secret in the cloudflare-production environment
(or as a repository secret); the deploy workflow supplies it at build time.
The Vite key is visible to browsers by design. Never use an unrestricted
server key. Without configuration the dialog offers an external Google Maps
link. Google imagery availability varies, and the link is always available
if the embedded panorama cannot be viewed. The iframe is only created when
the visitor opens the dialog and removed when it closes.
