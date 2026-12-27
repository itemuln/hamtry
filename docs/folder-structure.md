# Hamtry structure and atomic design

Hamtry uses native Web Components, custom reactive signals and JavaScript ES modules.
Atomic design describes UI composition, not business/service architecture. Feature
controllers and state remain separate from UI components.

```text
frontend/
  config/               Vite, ESLint and saved theme overrides
    cloudflare/         Local Worker configs and ignored secrets
  public/               Static assets
  server/
    index.js             Built local HTTP server
    development/        Local launchers and readiness probe
      demo/             Local-only demo account/listing seeds
    routes/             Theme, liveness and document PDF adapters
    build/              Offline build plugin
    workers/            Cloudflare gateway, local API and chat Durable Object
  tests/                Tests and fixtures
  src/                  Application and reusable UI
frontend/src/
  pages/                 HTML entry points (three production, one dev-only)
  library/               Reusable framework and UI library
    core/                Signals, scopes, DOM, motion, base element
    design-system/       Tokens, shared CSS and theme
    components/
      atoms/             Button, badge, inputs, chip
      molecules/         Tabs, dialog
      organisms/         Listing cards, navbar, door
      index.js           Component registration
    index.js             @hamtry/library public API
  app/
    main.js              Application bootstrap and custom-element registration
    features/
      home/              Page composition and route controller
      search/            Search controller, filter model, options and UI
      listings/          Catalog, listing model, API service and UI
        media/            Photo processing, IndexedDB reader and photo worker
      chat/              Conversation, messaging, meeting and contract UI
        atoms/            Chat icons and decision button
        molecules/        chat-bubble/, meeting-picker/
        organisms/        chat-thread/, conversation-list/, chat-composer/,
                          chat-request/, agreements/, contract-dialog/
        templates/        Chat workspace layout
        controller.js     Coordinates chat state and actions
        service.js        Sends messages and attachments
      discovery/         Сонголт — swipe card, deck, gesture, service
      account/           Profile, login, current-user service and security UI
        verification/     Passkeys, challenge, QR/session, selfie tracking and worker
      dashboard/         Provider dashboard, widgets and feature icons
      documents/         Contract files and editor
        services/         DOCX store, PDF rendering and placeholder keys
      map/               MapLibre maps and apartment map
      workspace/         Calendar, navigation rail, blocked accounts and lease management
      notifications/     Notification centre
      demo/              Development component showcase and its entry point
      policy/            Terms and privacy
    shared/              Application-wide helpers
      atoms/icons/        Shared app icons
      http/               Common fetch client and error handling
      dates/              Calendar utility
      format/             Money formatting
      geo/                Coordinate validation
      workers/            Worker request/response client
    routing/             Hash route parsing
    state/               Cross-feature reactive store and local persistence
    offline/             Service worker
  assets/                Images
  styles/                Shared base CSS
backend/
  api/
    src/
      app.js              Hono application and route registration
      auth/               Better Auth setup, session middleware, access tokens and account policy
      features/           Feature controllers, services and repositories
        notifications/    Event matching, outbox relay, delivery and email
      integrations/       External email, SMS and web-push providers
      transports/         GraphQL and OpenAPI
      utils/              Shared validation, errors and helpers
      workers/            Cloudflare core and background Worker entry points
    migrations/          D1 migrations (never delete applied migrations)
    tests/               API tests
  liveness/              Python face verification
infrastructure/
  cloudflare/            Production Worker configuration
  vps/                   Active independent liveness installer
  legacy/                Retired Java/VPS assets, not automated
```

## Composition rules

- Atoms have no app business logic and should not depend on higher layers.
- Molecules combine atoms into one control.
- Organisms compose controls and display a complete UI section.
- Templates compose organisms into page layouts; pages coordinate the route and feature state.
- Generic UI is imported via `@hamtry/library`. App-wide helpers live in `app/shared`.
- Feature-specific UI belongs in `app/features/<feature>/<level>/<component-name>/`.
  Use kebab-case names. Keep a component's markup, styles and related helpers together.
- Use only the atomic levels a feature needs; do not create empty layers.
- Higher-level organisms and templates receive lower-level UI. Molecules receive data
  and callbacks instead of owning page state or directly importing a service where avoidable.
- Shared components keep a folder per component or cohesive family (e.g. form fields
  share their base element).
- Do not duplicate design tokens or put network calls in generic library controls.
- Leave React scoped to the existing analytics and document-editor integration.
- Production configs are in infrastructure; local Wrangler configs and ignored secrets
  live in frontend/config/cloudflare. Local D1 and R2 remain in frontend/.wrangler/state.
- Backend controllers own the HTTP interface; services own domain decisions; repositories own persistence.
  No empty pass-through files just to satisfy a folder hierarchy.

Монгол: Atomic design нь UI-ийг жижиг, дахин ашиглах боломжтой хэсгээс том
хэсэг рүү нийлүүлдэг. Controller, service, repository нь өгөгдөл болон бизнес
логикийн хариуцлагыг тусгаарлана. Хоёр бүтэц нь бие биеэ орлохгүй.

Profile navigation uses `account/molecules/profile-tabs/` for the “Миний тухай”, notifications, agreements and calendar tabs inside the
existing profile details section. Their existing
hash routes stay unchanged. The workspace-level empty guides are composed by
`workspace/molecules/empty-guide/`; their host screens retain the API logic. The shared loading skeleton is in shared/molecules/loading-skeleton/.
