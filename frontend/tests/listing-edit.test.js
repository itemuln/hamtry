import test from 'node:test'
import assert from 'node:assert/strict'
import { savePropertyDraft } from '../src/app/features/listings/service.js'

test('editing a listing updates its details without replacing its existing gallery', async t => {
  const calls = []
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = async (url, options) => {
    calls.push({ url, method: options.method, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ data: { id: 'owned-listing', status: 'draft' } }), {
      headers: { 'Content-Type': 'application/json' }
    })
  }
  const record = {
    serverId: 'owned-listing', title: 'Шинэ гарчиг', description: 'Шинэ дэлгэрэнгүй тайлбар',
    district: 'Хан-Уул', area: 'Зайсан', size: '28 м²', conditionCodes: ['furnished'],
    price: 800000, available: '2026-12-20', location: [106.9, 47.9],
    deposit: 'Нэг сарын түрээс', depositAmount: 800000, utilities: 'included',
    rooms: [{ name: 'Одоо байгаа өрөө', photos: [{ id: 'existing-photo' }] }]
  }
  assert.equal(await savePropertyDraft(record, null), 'owned-listing')
  assert.deepEqual(calls.map(({ url, method }) => [url, method]), [['/api/v1/listings/owned-listing', 'PUT']])
  assert.equal(calls[0].body.title, 'Шинэ гарчиг')
  assert.equal(calls[0].body.area, 'Зайсан')
  assert.equal(calls[0].body.size, '28 м²')
  assert.equal(calls[0].body.deposit, record.deposit)
  assert.equal(calls[0].body.depositAmount, record.depositAmount)
  assert.equal(calls[0].body.utilities, record.utilities)
  assert.deepEqual(calls[0].body.conditions, ['furnished'])
})
