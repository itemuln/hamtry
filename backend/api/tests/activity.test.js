import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Hono } from 'hono'
import { testDatabase } from './d1.js'
import { registerActivity } from '../src/features/activity/controller.js'
import { processActivity, relayActivity } from '../src/features/notifications/service.js'
import { sendWebPush } from '../src/integrations/web-push.js'

test('activity projects each persisted operation once and isolates owner analytics and notifications', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const app = new Hono()
  registerActivity(app, (c, next) => {
    c.set('user', { id: c.req.header('X-Test-Account') })
    return next()
  })
  const date = new Date().toISOString()
  for (const id of ['owner', 'visitor', 'beside']) {
    await DB.prepare(
      'INSERT INTO user (id,name,email,createdAt,updatedAt,emailVerified) VALUES (?,?,?,?,?,1)',
    )
      .bind(id, id, `${id}@test.invalid`, date, date)
      .run()
  }
  for (const id of ['owner', 'beside'])
    await DB.prepare('INSERT INTO advertiser_profiles VALUES (?,?)').bind(id, Date.now()).run()
  await DB.prepare(
    `
    INSERT INTO listings(id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
    VALUES ('listing','owner','rooms','draft','Room','A published room','Хан-Уул',1000,?,?,?)
  `,
  )
    .bind(date.slice(0, 10), Date.now(), Date.now())
    .run()
  await DB.prepare("UPDATE listings SET status='published' WHERE id='listing'").run()
  const call = async (id, path, method = 'GET', body) => {
    const headers = { 'X-Test-Account': id, ...(body && { 'Content-Type': 'application/json' }) }
    return app.request(path, { method, headers, ...(body && { body: JSON.stringify(body) }) }, { DB })
  }
  assert.equal((await call('owner', '/listings/listing/views', 'POST')).status, 204)
  assert.equal((await call('visitor', '/listings/listing/views', 'POST')).status, 204)
  assert.equal((await call('visitor', '/listings/listing/views', 'POST')).status, 204)
  for (let i = 0; i < 2; i++) {
    await DB.prepare("INSERT INTO saved_listings VALUES ('visitor','listing',?)").bind(Date.now()).run()
    await DB.prepare("DELETE FROM saved_listings WHERE user_id='visitor' AND listing_id='listing'").run()
  }
  await DB.prepare(
    `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at)
      VALUES ('chat','listing','visitor','owner',?,?)`,
  )
    .bind(Date.now(), Date.now())
    .run()
  assert.equal(
    (
      await call('owner', '/me/notification-preferences/message', 'PUT', {
        inApp: false,
        email: true,
        push: false,
      })
    ).status,
    204,
  )
  await DB.prepare(
    `
    INSERT INTO chat_messages(id,chat_id,sender_id,body,created_at)
    VALUES ('msg','chat','visitor','Private conversation',?)
  `,
  )
    .bind(Date.now())
    .run()
  const batch = []
  const queue = { sendBatch: async (messages) => batch.push(...messages) }
  await relayActivity(DB, queue)
  await relayActivity(DB, queue)
  assert.equal(batch.length, 5)
  const sent = []
  const env = {
    DB,
    ACTIVITY_MAILER: {
      fetch: async (url, options) => {
        sent.push({ url, ...options, body: JSON.parse(options.body) })
        return new Response(null, { status: 204 })
      },
    },
  }
  for (const message of batch) {
    await processActivity(env, message.body.id)
    await processActivity(env, message.body.id)
  }
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].body, { kind: 'message', to: 'owner@test.invalid' })
  assert.equal(sent[0].headers['Idempotency-Key'], 'message:msg:email')
  const stats = (await (await call('owner', '/me/analytics?listing=listing')).json()).data
  assert.equal(stats.uniqueVisitors, 1)
  assert.equal(stats.includesDemo, false)
  assert.deepEqual(stats.daily, [{ day: date.slice(0, 10), views: 1, saves: 1, inquiries: 1 }])
  assert.equal((await call('beside', '/me/analytics?listing=listing')).status, 404)
  assert.equal((await call('visitor', '/me/analytics')).status, 403)
  const notifications = (await (await call('owner', '/me/notifications')).json()).data
  assert.equal(notifications.unread, 2)
  assert.ok(notifications.items.every(({ kind }) => kind !== 'message'))
  const item = notifications.items[0].id
  const read = `/me/notifications/${encodeURIComponent(item)}/read`
  assert.equal((await call('beside', read, 'PUT')).status, 404)
  assert.equal((await call('owner', read, 'PUT')).status, 204)
  assert.equal((await (await call('owner', '/me/notifications')).json()).data.unread, 1)
})

test('Web Push signs the provider origin and delivers a notification without private content', async () => {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )
  const publicBytes = await crypto.subtle.exportKey('raw', publicKey)
  const privateJwk = await crypto.subtle.exportKey('jwk', privateKey)
  const env = {
    ACTIVITY_PUSH_KEY: Buffer.from(publicBytes).toString('base64url'),
    ACTIVITY_VAPID_PRIVATE_KEY: privateJwk.d,
    ACTIVITY_VAPID_SUBJECT: 'mailto:push@test.invalid',
  }
  const send = async (url, options) => {
    assert.equal(url, 'https://fcm.googleapis.com/example')
    assert.equal(options.body, undefined)
    assert.equal(options.redirect, 'manual')
    const [, token] = /^vapid t=([^,]+), k=/.exec(options.headers.Authorization)
    const [header, claims, signature] = token.split('.')
    assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://fcm.googleapis.com')
    assert.ok(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        publicKey,
        Buffer.from(signature, 'base64url'),
        new TextEncoder().encode(`${header}.${claims}`),
      ),
    )
    return new Response(null, { status: 201 })
  }
  assert.equal(
    await sendWebPush(env, { endpoint: 'https://fcm.googleapis.com/example' }, 'example', Date.now(), send),
    'sent',
  )
  assert.equal(
    await sendWebPush(env, { endpoint: 'https://example.invalid/' }, 'example', Date.now(), send),
    'expired',
  )
})
