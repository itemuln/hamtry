import { createApi } from '../../backend/api/src/app.js'
import { testDatabase } from '../../backend/api/tests/d1.js'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import worker from '../server/workers/worker.js'
import { readTheme } from '../server/routes/theme-store.js'
import { exportTheme, themeCss } from '../src/library/design-system/theme.js'

const origin = 'https://hamtry.example'
const request = (path, options) => new Request(origin + path, options)
const production = createApi()
const sandbox = createApi({ legacySelfieSandbox: true })
const env = { LIVENESS_ORIGIN: 'https://inference.example' }

test('Worker preserves the saved theme JSON and CSS, with public writes denied', async () => {
  const theme = await readTheme()
  assert.deepEqual(await (await worker.fetch(request('/api/theme'), env)).json(), exportTheme(theme))
  assert.equal(await (await worker.fetch(request('/hamtry-theme.css'), env)).text(), themeCss(theme))
  assert.equal((await worker.fetch(request('/api/theme', { method: 'PUT', body: '{}' }), env)).status, 403)
})

test('Worker blocks editor aliases and internal backend routes before asset lookup', async () => {
  for (const path of ['/components', '/components.html', '/components/', '/editor', '/editor.html', '/editor/', '/%65ditor.html', '/actuator/health', '/api/missing']) {
    assert.equal((await worker.fetch(request(path), env)).status, 404, path)
  }
  let assetRequest
  const assets = { fetch: async req => { assetRequest = req; return new Response('asset') } }
  assert.equal(await (await worker.fetch(request('/explore.html'), { ...env, ASSETS: assets })).text(), 'asset')
  assert.equal(new URL(assetRequest.url).pathname, '/explore.html')
  await worker.fetch(request('/'), { ...env, ASSETS: assets })
  assert.equal(new URL(assetRequest.url).pathname, '/index.html')
})

test('Selfie verification requires a session and never forwards unauthenticated frames', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('must not forward') })
  const DB = testDatabase(); t.after(() => DB.close())
  const authEnv = { ...env, DB, AUTH_SECRET: 'test-only-not-a-real-secret-'.repeat(3), APP_ORIGIN: origin }
  const response = await sandbox.fetch(request('/api/liveness/sessions', { method: 'POST', body: '{}', headers: { Origin: origin, 'Content-Type': 'application/json' } }), authEnv)
  assert.equal(response.status, 401)
  assert.equal(fetchMock.mock.callCount(), 0)
  assert.equal((await sandbox.fetch(request('/api/liveness/verify', { method: 'POST', body: 'a'.repeat(1600001), headers: { Origin: origin } }), authEnv)).status, 413)
  assert.equal((await worker.fetch(request('/api/v1/listings', { method: 'POST', body: '{}', headers: { Origin: 'https://other.example' } }), { CORE: { fetch: req => production.fetch(req, authEnv) } })).status, 403)
})

test('Selfie proxy reports an upstream failure and rejects redirects', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline') })
  assert.equal((await sandbox.fetch(request('/api/liveness/health'), env)).status, 503)
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 302, headers: { Location: 'https://other.example' } }))
  assert.equal((await sandbox.fetch(request('/api/liveness/health'), env)).status, 502)
})

test('Production disables the selfie proxy without an HTTPS inference origin', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('must not forward') })
  for (const LIVENESS_ORIGIN of [undefined, 'http://inference.example']) {
    const CORE = { fetch: req => production.fetch(req, { LIVENESS_ORIGIN, LEGACY_SELFIE_SANDBOX: true }) }
    const response = await worker.fetch(request('/api/liveness/health'), { CORE })
    assert.equal(response.status, 503)
    assert.equal((await response.json()).error.code, 'VERIFICATION_UNAVAILABLE')
  }
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('Production forwards camera health but blocks anonymous sessions and frames', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), env.LIVENESS_ORIGIN + '/api/liveness/health')
    return Response.json({ status: 'ready' })
  })
  const DB = testDatabase(); t.after(() => DB.close())
  const authEnv = { ...env, DB, AUTH_SECRET: 'test-only-not-a-real-secret-'.repeat(3), APP_ORIGIN: origin }
  const CORE = { fetch: req => production.fetch(req, authEnv) }
  assert.equal((await worker.fetch(request('/api/liveness/health'), { CORE })).status, 200)
  for (const action of ['sessions', 'verify']) {
    const response = await worker.fetch(request('/api/liveness/' + action, {
      method: 'POST', body: '{}', headers: { Origin: origin, 'Content-Type': 'application/json' },
    }), { CORE })
    assert.equal(response.status, 401)
  }
  assert.equal(fetchMock.mock.callCount(), 1)
})

test('Email registration returns the remaining cooldown without blocking sign-in', async t => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const options = { DB, AUTH_SECRET: 'local-test-only-'.repeat(4), APP_ORIGIN: origin }
  const submit = action => production.fetch(request('/api/auth/' + action + '/email', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '192.0.2.50', Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bad-address', name: 'Test', password: 'invalid' }),
  }), options)
  for (let attempt = 0; attempt < 3; attempt++) assert.equal((await submit('sign-up')).status, 400)
  const blocked = await submit('sign-up')
  assert.equal(blocked.status, 429)
  const seconds = Number(blocked.headers.get('Retry-After'))
  assert.ok(seconds > 0 && seconds <= 60)
  assert.notEqual((await submit('sign-in')).status, 429)
})

test('Worker serves PMTiles byte ranges as 206 because static assets ignore Range', async () => {
  const bytes = Uint8Array.from({ length: 100 }, (_, index) => index)
  let fetches = 0
  const assets = { fetch: async () => { fetches++; return new Response(bytes) } }
  const get = range => worker.fetch(request('/tiles/ulaanbaatar.pmtiles', { headers: { Range: range } }), { ...env, ASSETS: assets })
  const partial = await get('bytes=10-19')
  assert.equal(partial.status, 206)
  assert.equal(partial.headers.get('Content-Range'), 'bytes 10-19/100')
  assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
  assert.equal((await (await get('bytes=95-')).arrayBuffer()).byteLength, 5)
  assert.equal((await get('bytes=200-300')).status, 416)
  assert.equal(fetches, 1, 'archive is loaded once per isolate')
})
