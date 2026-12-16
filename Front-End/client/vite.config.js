import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import { themeRoute } from './server/theme-store.js'
import { pdfRoute } from './server/document-pdf.js'
import { offlineBuild } from './server/offline-build.js'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@hamtry/library': resolve(import.meta.dirname, 'src/library/index.js'),
    },
  },
  server: {
    proxy: {
      // Улаанбаатарын tile файл public/tiles дотор байвал шууд өгнө; байхгүй бол Protomaps-ийн нийтийн build-ээс уншина.
      '/tiles/ulaanbaatar.pmtiles': {
        target: 'https://build.protomaps.com', changeOrigin: true, rewrite: () => '/20261216.pmtiles',
        bypass: req => existsSync(resolve(import.meta.dirname, 'public/tiles/ulaanbaatar.pmtiles')) ? req.url : undefined,
      },
      '/api/dev': 'http://127.0.0.1:8787',
      '/api/graphql': 'http://127.0.0.1:8787',
      '/api/openapi.json': 'http://127.0.0.1:8787',
      '/api/docs': 'http://127.0.0.1:8787',
      '/api/v1': { target: 'http://127.0.0.1:8787', ws: true },
      '/api/auth': { target: 'http://127.0.0.1:8787', changeOrigin: false },
      '/api/liveness': 'http://127.0.0.1:8787',
    },
  },
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      input: {
        app: resolve(import.meta.dirname, 'index.html'),
        explore: resolve(import.meta.dirname, 'explore.html'),
        policy: resolve(import.meta.dirname, 'policy.html'),
      },
    },
  },
  plugins: [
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
