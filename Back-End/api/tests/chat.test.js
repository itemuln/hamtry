import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, problem } from '../src/utils/errors.js'
import { Hono } from 'hono'
import { chatController } from '../src/features/chat/controller.js'
import { testDatabase } from './d1.js'

test('chat worker keeps messages between participants and validates writes', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const now = new Date().toISOString(),
    listingId = '10000000-0000-4000-8000-000000000000'
  for (const [id, name] of [
    ['owner', 'Эзэмшигч'],
    ['seeker', 'Сонирхогч'],
    ['other', 'Бусад'],
  ]) {
    await DB.prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)')
      .bind(id, name, `${id}@test.invalid`, now, now)
      .run()
  }
  await DB.prepare(
    `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  )
    .bind(
      listingId,
      'owner',
      'rooms',
      'published',
      'Өрөө',
      'Туршилтын өрөө',
      'Хан-Уул',
      800000,
      '2026-11-20',
      Date.now(),
      Date.now(),
    )
    .run()
  const app = new Hono()
  app.onError((error, c) => {
    if (error instanceof ApiError) return problem(c, error.status, error.code, error.details)
    throw error
  })
  app.route(
    '/chats',
    chatController(async (c, next) => {
      const id = c.req.header('X-Test-User')
      if (!id) return c.json({ error: { code: 'UNAUTHORIZED' } }, 401)
      c.set('user', { id })
      c.set('session', { id: 'session-' + id })
      return next()
    }),
  )
  const notifications = []
  const CHAT_HUB = {
    getByName: (id) => ({
      fetch(input, options) {
        if (new URL(input).pathname === '/notify') {
          notifications.push(id)
          return Promise.resolve(new Response(null, { status: 204 }))
        }
        assert.equal(options.headers['X-Session-Id'], 'session-' + id)
        return Promise.resolve(Response.json({ subscribed: id }))
      },
    }),
  }
  const call = async (path, user, method = 'GET', body, extraHeaders = {}) => {
    const response = await app.fetch(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          ...(user ? { 'X-Test-User': user } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...extraHeaders,
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      { DB, CHAT_HUB },
    )
    return { status: response.status, data: await response.json() }
  }
  assert.equal((await call('/chats', null)).status, 401)
  assert.equal((await call('/chats/events', null, 'GET', null, { Upgrade: 'websocket' })).status, 401)
  assert.equal((await call('/chats/events', 'seeker')).status, 426)
  assert.equal(
    (
      await call('/chats/events', 'seeker', 'GET', null, {
        Upgrade: 'websocket',
        Origin: 'https://other.test',
      })
    ).status,
    403,
  )
  assert.equal(
    (await call('/chats/events', 'seeker', 'GET', null, { Upgrade: 'websocket', Origin: 'http://localhost' }))
      .data.subscribed,
    'seeker',
  )
  assert.equal((await call('/chats', 'owner', 'POST', { listingId })).status, 409)
  assert.equal(
    (await call('/chats', 'seeker', 'POST', { listingId: '20000000-0000-4000-8000-000000000000' })).status,
    404,
  )
  const blocked = await call('/chats', 'seeker', 'POST', { listingId })
  assert.equal(blocked.status, 403)
  assert.equal(blocked.data.error.code, 'LIVENESS_REQUIRED')
  await DB.prepare("INSERT INTO identity_verifications VALUES ('seeker','liveness',?,?)")
    .bind(Date.now(), Date.now() + 60000)
    .run()
  const created = await call('/chats', 'seeker', 'POST', { listingId })
  assert.equal(created.status, 201)
  const id = created.data.data.id
  assert.deepEqual(notifications, ['owner', 'seeker'])
  assert.equal((await call('/chats', 'seeker', 'POST', { listingId })).data.data.id, id)
  assert.equal((await call('/chats', 'owner')).data.data[0].other_name, 'Сонирхогч')
  assert.equal((await call('/chats', 'other')).data.data.length, 0)
  assert.equal((await call(`/chats/${id}/messages`, 'other')).status, 404)
  assert.equal((await call(`/chats/${id}/messages`, 'seeker', 'POST', { body: '   ' })).status, 422)
  assert.equal(
    (await call(`/chats/${id}/messages`, 'seeker', 'POST', { body: '<script>alert(1)</script>' })).status,
    201,
  )
  assert.equal(
    (await call(`/chats/${id}/messages`, 'owner', 'POST', { body: '  Сайн байна уу  ' })).data.data.body,
    'Сайн байна уу',
  )
  assert.equal((await call('/chats', 'seeker')).data.data[0].last_sender_id, 'owner')
  assert.deepEqual(
    (await call(`/chats/${id}/messages`, 'seeker')).data.data.map((message) => message.body),
    ['<script>alert(1)</script>', 'Сайн байна уу'],
  )
  assert.equal((await call(`/chats/${id}/messages`, 'other', 'POST', { body: 'Нууц' })).status, 404)
  const keyed = { body: 'Нэг удаа илгээх', idempotencyKey: '50000000-0000-4000-8000-000000000000' }
  const fresh = await call(`/chats/${id}/messages`, 'seeker', 'POST', keyed)
  const replay = await call(`/chats/${id}/messages`, 'seeker', 'POST', keyed)
  assert.equal(fresh.status, 201)
  assert.equal(replay.status, 200)
  assert.equal(fresh.data.data.id, replay.data.data.id)
  assert.equal(
    (await call(`/chats/${id}/messages`, 'seeker', 'POST', { ...keyed, body: 'Өөр агуулга' })).status,
    409,
  )

  assert.equal((await call(`/chats/${id}/messages?before=missing`, 'seeker')).data.data.length, 0)
  const first = (await call(`/chats/${id}/messages`, 'seeker')).data.data[0].id
  assert.equal((await call(`/chats/${id}/messages?before=${first}`, 'seeker')).data.data.length, 0)
  assert.equal(
    (await call(`/chats/${id}/meetings`, 'seeker', 'POST', { startsAt: Date.now() - 1, note: '' })).status,
    422,
  )
  assert.equal(
    (await call(`/chats/${id}/meetings`, 'other', 'POST', { startsAt: Date.now() + 86400000, note: '' }))
      .status,
    404,
  )
  const proposed = await call(`/chats/${id}/meetings`, 'seeker', 'POST', {
    startsAt: Date.now() + 86400000,
    note: 'Орцны үүдэнд',
  })
  assert.equal(proposed.status, 201)
  const meetingId = proposed.data.data.id
  assert.deepEqual((await call('/chats/meetings', 'seeker')).data.data, [])
  assert.equal(
    (await call(`/chats/${id}/meetings/${meetingId}/decision`, 'seeker', 'POST', { status: 'accepted' }))
      .status,
    404,
  )
  assert.equal(
    (await call(`/chats/${id}/meetings/${meetingId}/decision`, 'other', 'POST', { status: 'accepted' }))
      .status,
    404,
  )
  assert.equal(
    (await call(`/chats/${id}/meetings/${meetingId}/decision`, 'owner', 'POST', { status: 'accepted' }))
      .status,
    200,
  )
  assert.equal((await call('/chats/meetings', 'seeker')).data.data[0].id, meetingId)
  assert.equal((await call('/chats/meetings', 'owner')).data.data[0].other_name, 'Сонирхогч')
  assert.deepEqual((await call('/chats/meetings', 'other')).data.data, [])
  assert.equal(
    (await call(`/chats/${id}/meetings/${meetingId}/decision`, 'owner', 'POST', { status: 'rejected' }))
      .status,
    404,
  )
  assert.equal((await call(`/chats/${id}/messages`, 'seeker')).data.data.at(-1).meeting_status, 'accepted')
  const base = Date.now() + 1000
  for (let index = 0; index < 101; index++) {
    await DB.prepare('INSERT INTO chat_messages (id,chat_id,sender_id,body,created_at) VALUES (?,?,?,?,?)')
      .bind(`page-${index}`, id, 'owner', `Message ${index}`, base + index)
      .run()
  }
  const latest = (await call(`/chats/${id}/messages`, 'seeker')).data.data
  assert.equal(latest.length, 100)
  assert.equal(latest[0].body, 'Message 1')
  const older = (await call(`/chats/${id}/messages?before=${latest[0].id}`, 'seeker')).data.data
  assert.deepEqual(
    older.map((message) => message.body),
    ['<script>alert(1)</script>', 'Сайн байна уу', 'Нэг удаа илгээх', 'Уулзалтын санал', 'Message 0'],
  )
  const identity = (user, state) => call(`/chats/${id}/identity`, user, 'PUT', { state })
  const peer = async (path = '/chats') => (await call(path, 'seeker')).data.data[0].other_name
  assert.equal(await peer(), 'Нууцлалтай хэрэглэгч')
  assert.equal(await peer('/chats/meetings'), 'Нууцлалтай хэрэглэгч')
  for (const user of ['seeker', 'other']) assert.equal((await identity(user, 'shared')).status, 404)
  assert.equal((await identity('owner', 'invalid')).status, 422)
  for (const state of ['private', 'pending', 'shared', 'private']) {
    assert.equal((await identity('owner', state)).status, 200)
    assert.equal((await call('/chats', 'owner')).data.data[0].identity_state, state)
    const expected = state === 'shared' ? 'Эзэмшигч' : 'Нууцлалтай хэрэглэгч'
    assert.equal(await peer(), expected)
    assert.equal(await peer('/chats/meetings'), expected)
  }
  const rejected = await call(`/chats/${id}/meetings`, 'owner', 'POST', {
    startsAt: Date.now() + 172800000,
    note: '',
  })
  assert.equal(
    (
      await call(`/chats/${id}/meetings/${rejected.data.data.id}/decision`, 'seeker', 'POST', {
        status: 'rejected',
      })
    ).status,
    200,
  )
  assert.equal((await call('/chats/meetings', 'owner')).data.data.length, 1)
})
