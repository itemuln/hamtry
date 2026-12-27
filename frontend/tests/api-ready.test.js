import test from 'node:test'
import assert from 'node:assert/strict'
import { probeApi, waitForApi } from '../server/development/api-ready.js'

test('rejects another app on the API port and reports HTTP errors', async () => {
  assert.equal((await probeApi(async () => Response.json({ service: 'other' }))).ready, undefined)
  assert.equal((await probeApi(async () => new Response('', { status: 503 }))).error, 'HTTP 503')
  assert.ok((await probeApi(async () => Response.json({ service: 'hamtry-api', status: 'ready' }))).ready)
})

test('allows a slow Worker cold start beyond 30 seconds', async () => {
  let clock = 0
  const ready = await waitForApi(() => false,
    async () => clock >= 195000 ? { ready: true } : { error: 'ECONNREFUSED' },
    async ms => { clock += ms }, () => clock)
  assert.ok(ready)
})

test('stops polling if Wrangler exits', async () => {
  assert.equal(await waitForApi(() => true, () => assert.fail()), false)
})
