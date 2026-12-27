import { apiPort, probeApi, waitForApi } from './api-ready.js'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const client = fileURLToPath(new URL('../..', import.meta.url))
const backend = resolve(client, '../backend/liveness')
const python = resolve(backend, '.venv/bin/python')
const port = process.env.LIVENESS_PORT || '8001'
const children = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
function start(command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' })
  children.push(child)
  child.on('error', error => { console.error(error.message); stop(1) })
  child.on('exit', code => { if (!stopping) stop(code ?? 1) })
  return child
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())

async function backendReady() {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/liveness/health`, { signal: AbortSignal.timeout(1000) })
    return response.ok && (await response.json()).status === 'ready'
  } catch { return false }
}

// Discovery testing does not require a running selfie model. Verification still fails closed.
const skipLiveness = process.env.HAMTRY_SKIP_LIVENESS === '1'
let ready = skipLiveness || await backendReady()
if (!ready && !existsSync(python)) {
  console.error('Python environment missing. See README.md: Selfie backend setup.')
  process.exitCode = 1
} else {
  if (skipLiveness) console.log('Skipping local selfie service. Face verification is unavailable.')
  else if (ready) console.log(`Using running selfie backend on port ${port}.`)
  else {
    start(python, ['-m', 'uvicorn', 'app:app', '--host', '127.0.0.1', '--port', port], backend)
    console.log('Loading selfie models…')
  }
  const deadline = Date.now() + 120000
  while (!stopping && !ready && Date.now() < deadline) {
    ready = await backendReady()
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  if (!stopping && ready) {
    const apiRoot = resolve(client, '../backend/api')
    if (!existsSync(resolve(apiRoot, 'node_modules/hono/package.json'))) {
      console.error('Hono dependencies missing. Run npm ci --prefix ../backend/api.'); stop(1)
    } else {
      const vars = resolve(client, 'config/cloudflare/.dev.vars')
      if (!existsSync(vars)) writeFileSync(vars, `AUTH_SECRET=${randomBytes(48).toString('hex')}\n`, { mode: 0o600 })
      let apiReady = (await probeApi()).ready
      if (!apiReady) {
        const migrated = await new Promise(resolveMigration => {
          const migration = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'hamtry-db-local', '--local', '--config', 'config/cloudflare/wrangler.local.jsonc', '--persist-to', resolve(client, '.wrangler/state')], { cwd: client, stdio: 'inherit' })
          migration.on('error', () => resolveMigration(false)); migration.on('exit', code => resolveMigration(code === 0))
        })
        if (!migrated) stop(1)
        else {
          start(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', 'config/cloudflare/wrangler.local.jsonc', '--persist-to', resolve(client, '.wrangler/state'), '--ip', '127.0.0.1', '--port', apiPort], client)
          apiReady = await waitForApi(() => stopping)
        }
      }
      if (!stopping && apiReady) start(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'config/vite.config.js', ...process.argv.slice(2)], client)
      else if (!stopping) { console.error('Hono API did not start.'); stop(1) }
    }
  } else if (!stopping) { console.error('Selfie backend did not start within 120 seconds.'); stop(1) }
}
