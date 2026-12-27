import test from 'node:test'
import assert from 'node:assert/strict'
import { createAccountCache } from '../src/app/shared/http/account-cache.js'

test('coalesces requests, caches until expiry and isolates account data', async () => {
  let calls = 0, stamp = 0
  const cache = createAccountCache(async () => ({ data: [++calls] }), 100, () => stamp)
  const [a, b] = await Promise.all([cache.read('a', '/x'), cache.read('a', '/x')])
  assert.deepEqual(a, b)
  a.data.push(999)
  assert.deepEqual(cache.peek('a', '/x'), { data: [1] })
  assert.deepEqual(await cache.read('b', '/x'), { data: [2] })
  stamp = 101
  assert.deepEqual(await cache.read('a', '/x'), { data: [3] })
  cache.invalidate()
  assert.equal(cache.peek('a', '/x'), undefined)
})
test('aborting a reader does not cancel other readers; invalidation detaches pending data', async () => {
  let resolve
  const cache = createAccountCache(() => new Promise(done => { resolve = done }))
  const controller = new AbortController()
  const a = cache.read('a', '/x', { signal: controller.signal })
  const b = cache.read('a', '/x')
  controller.abort()
  await assert.rejects(a, { name: 'AbortError' })
  cache.invalidate('a', ['/x'])
  resolve({ data: 1 })
  assert.deepEqual(await b, { data: 1 })
  assert.equal(cache.peek('a', '/x'), undefined)
  cache.set('a', '/x', { data: 2 })
  assert.deepEqual(cache.peek('a', '/x'), { data: 2 })
})
