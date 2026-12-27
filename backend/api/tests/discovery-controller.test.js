import test from 'node:test'
import assert from 'node:assert/strict'
import { Hono } from 'hono'
import { registerDiscovery } from '../src/features/discovery/controller.js'
import { testDatabase } from './d1.js'

test('discovery uses chat verification, delivers once and keeps the same chat on retry', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const listingId = crypto.randomUUID()
  for (const id of ['owner', 'seeker']) {
    await DB.prepare('INSERT INTO user(id,name,email,createdAt,updatedAt,emailVerified) VALUES(?,?,?,1,1,1)')
      .bind(id, id, id + '@example.com')
      .run()
  }
  await DB.prepare(
    `INSERT INTO listings
    (id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
    VALUES (?,'owner','rooms','published','Room','Description','Баянгол',600000,'2027-01-01',1,1)`,
  )
    .bind(listingId)
    .run()
  const routes = new Hono()
  routes.use('*', (c, next) => {
    c.set('user', { id: 'seeker' })
    return next()
  })
  routes.onError((error, c) => c.json({ code: error.code }, error.status || 500))
  const notified = []
  registerDiscovery(routes, (_, id) => notified.push(id))
  const swipe = () =>
    routes.request(
      '/discovery',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      },
      { DB },
    )
  assert.equal((await swipe()).status, 403)
  for (const category of ['liveness', 'dan']) {
    await DB.prepare("INSERT INTO identity_verifications VALUES ('seeker',?,?,?)")
      .bind(category, Date.now(), Date.now() + 60000)
      .run()
  }
  const first = await swipe()
  assert.equal(first.status, 201)
  const { data } = await first.json()
  assert.equal(data.created, true)
  const second = await swipe()
  assert.equal(second.status, 200)
  assert.deepEqual((await second.json()).data, { chatId: data.chatId, created: false })
  assert.deepEqual(notified, [data.chatId])
})
