import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Hono } from 'hono'
import { registerContractDocuments } from '../src/features/contract-documents/controller.js'
import { testDatabase } from './d1.js'

test('contract bytes stay in R2 and only the owner can list, replace or delete them', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  for (const id of ['owner', 'other']) {
    await DB.prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)')
      .bind(id, id, id + '@example.test', 'now', 'now')
      .run()
  }
  const objects = new Map()
  const PHOTOS = {
    put: async (key, bytes) => objects.set(key, bytes),
    get: async (key) => (objects.has(key) ? { body: objects.get(key) } : null),
    delete: async (key) => objects.delete(key),
  }
  const app = new Hono()
  registerContractDocuments(app, async (c, next) => {
    c.set('user', { id: c.req.header('X-Test-User') })
    await next()
  })
  const list = '/me/documents'
  const item = list + '/document-' + crypto.randomUUID()
  const call = (path, method, user = 'owner', body) =>
    app.request(
      path,
      {
        method,
        body,
        headers: { 'X-Test-User': user },
      },
      { DB, PHOTOS },
      { waitUntil() {} },
    )
  const upload = (byte) => {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array([80, 75, 3, 4, byte])]), 'Гэрээ.docx')
    return form
  }
  assert.equal((await call(item, 'POST', 'owner', upload(1))).status, 204)
  assert.match([...objects.keys()][0], /^contracts\//)
  assert.deepEqual((await (await call(list, 'GET', 'other')).json()).data, [])
  assert.equal((await call(item, 'GET', 'other')).status, 404)
  assert.equal((await call(item, 'PUT', 'other', upload(2))).status, 404)
  assert.equal((await call(item, 'DELETE', 'other')).status, 204)
  assert.equal((await call(item, 'PUT', 'owner', upload(2))).status, 204)
  assert.equal(objects.size, 1)
  assert.equal(new Uint8Array(await (await call(item, 'GET')).arrayBuffer()).at(-1), 2)
  assert.equal((await (await call(list, 'GET')).json()).data[0].name, 'Гэрээ.docx')
  assert.equal((await call(item, 'DELETE')).status, 204)
  assert.equal(objects.size, 0)
  assert.equal((await call(item, 'PUT', 'owner', upload(3))).status, 404)
})
