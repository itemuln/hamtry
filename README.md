# Hamtry

Room and roommate discovery, built with native Web Components and the custom
Hamtry reactive framework. Hono APIs run on Cloudflare Workers with D1, R2,
Durable Objects and Queues. Face verification runs on a separate Python service.

## Local development

On macOS, run `./Start-Hamtry.command`, or use:

```sh
cd frontend
npm ci
npm ci --prefix ../backend/api
npm run dev
```

Open http://localhost:5173. Development credentials and local Cloudflare state
are ignored and must not be committed.

## Verification

```sh
cd frontend
npm run lint
npm test
npm run api:test
npm run build
```

See [documentation](docs/README.md) and [atomic design / folder structure](docs/folder-structure.md).
Production deployment is managed by the Cloudflare workflow; retired VPS Java
deployment assets are archived in infrastructure/legacy, not executed by CI.
