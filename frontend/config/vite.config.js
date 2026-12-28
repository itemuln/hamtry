import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig, normalizePath } from 'vite'
import { themeRoute } from '../server/routes/theme-store.js'
import { pdfRoute } from '../server/routes/document-pdf.js'
import { offlineBuild } from '../server/build/offline-build.js'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
const frontend = resolve(import.meta.dirname, '..')
const pages = resolve(frontend, 'src/pages')
const apiTarget = 'http://127.0.0.1:' + (process.env.HAMTRY_API_PORT || '8787')

// HTML entries stay at their existing public URLs.

export default defineConfig({
  root: pages,
  envDir: frontend,
  publicDir: resolve(frontend, 'public'),
  cacheDir: resolve(frontend, 'node_modules/.vite'),
  resolve: {
    alias: {
      '@hamtry/library': resolve(frontend, 'src/library/index.js'),
    },
  },
  server: {
    fs: {
      // Keep Wrangler's local credentials and database outside browser access.
      deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc',
        '.yarnrc.yml', '**/.git/**', '.dev.vars*', '**/.wrangler/**'],
    },
    proxy: {
      // Улаанбаатарын tile файл public/tiles дотор байвал шууд өгнө; байхгүй бол Protomaps-ийн нийтийн build-ээс уншина.
      '/tiles/ulaanbaatar.pmtiles': {
        target: 'https://build.protomaps.com', changeOrigin: true, rewrite: () => '/20261216.pmtiles',
        bypass: req => existsSync(resolve(frontend, 'public/tiles/ulaanbaatar.pmtiles')) ? req.url : undefined,
      },
      '/api/dev': apiTarget,
      '/api/graphql': apiTarget,
      '/api/openapi.json': apiTarget,
      '/api/docs': apiTarget,
      '/api/v1': { target: apiTarget, ws: true },
      '/api/auth': { target: apiTarget, changeOrigin: false },
      '/api/liveness': apiTarget,
    },
  },
  worker: { format: 'es' },
  build: {
    outDir: resolve(frontend, 'dist'),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        app: resolve(pages, 'index.html'),
        explore: resolve(pages, 'explore.html'),
        policy: resolve(pages, 'policy.html'),
        // Камер HTTPS шаарддаг тул утсаар туршихын тулд production-д гарна; хаанаас ч холбогдоогүй.
        panorama: resolve(pages, 'panorama.html'),
      },
    },
  },
  plugins: [
    {
      name: 'hamtry-page-source-paths',
      transformIndexHtml: {
        order: 'pre',
        handler(html, { server }) {
          if (!server) return html
          // Browser URLs cannot traverse above Vite's HTML root.
          return html.replace(/(src|href)="((?:\.\.\/)+(?:app|node_modules)\/[^"]+)"/g, (_, attr, path) => {
            const target = normalizePath(resolve(pages, path)).replace(/^\//, '')
            return `${attr}="/@fs/${target}"`
          })
        },
      },
    },
    offlineBuild(),
    {
      name: 'hamtry-shared-theme',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (pdfRoute(req, res)) return
          void themeRoute(req, res).then((handled) => {
            if (!handled) next()
          })
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (pdfRoute(req, res)) return
          void themeRoute(req, res).then((handled) => {
            if (!handled) next()
          })
        })
      },
    },
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
})
