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
  assert.equal(blocked.data.error.code, 'VERIFICATION_INCOMPLETE')
  // Чат эхлүүлэхэд 5 шалгуураас 3 (60%) хэрэгтэй: нүүр, ДАН, и-мэйл.
  for (const category of ['liveness', 'dan'])
    await DB.prepare("INSERT INTO identity_verifications VALUES ('seeker',?,?,?)")
      .bind(category, Date.now(), Date.now() + 60000)
      .run()
  await DB.exec("UPDATE user SET emailVerified=1 WHERE id='seeker'")
  const created = await call('/chats', 'seeker', 'POST', { listingId })
  assert.equal(created.status, 201)
  const id = created.data.data.id
  assert.deepEqual(notifications, ['owner', 'seeker'])
  assert.equal((await call('/chats', 'seeker', 'POST', { listingId })).data.data.id, id)
  assert.equal((await call('/chats', 'owner')).data.data[0].other_name, 'Сонирхогч')
  await DB.prepare("INSERT INTO rooms (id,listing_id,name,position) VALUES ('room',?,'Room',0)")
    .bind(listingId)
    .run()
  await DB.prepare(
    `INSERT INTO photos (id,listing_id,room_id,owner_id,object_key,variant,mime,bytes,width,height,position,created_at)
     VALUES ('cover',?,'room','owner','cover','card','image/png',1,1,1,0,?)`,
  )
    .bind(listingId, Date.now())
    .run()
  assert.equal((await call('/chats', 'seeker')).data.data[0].photo_id, 'cover')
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
  assert.equal((await call('/chats', 'owner')).data.data[0].incoming_request, 1)
  assert.equal((await call('/chats', 'seeker')).data.data[0].incoming_request, 0)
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

  const deals = '/chats/' + id + '/agreements'
  const propose = (body) => call(deals, 'seeker', 'POST', body)
  const offer = await propose({ rent: 710000 })
  assert.equal(offer.status, 200)
  const url = deals + '/' + offer.data.data.id
  assert.equal((await call(url, 'other', 'POST', { action: 'accept' })).status, 404)
  assert.equal((await call(url, 'seeker', 'POST', { action: 'accept' })).status, 409)
  assert.equal((await call(url, 'owner', 'POST', { action: 'decline' })).status, 200)
  const next = await propose({ rent: 720000 })
  assert.equal(
    (await call(deals + '/' + next.data.data.id, 'owner', 'POST', { action: 'accept' })).status,
    200,
  )
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const terms = await propose({
    rent: 720000,
    deposit: 500000,
    start: date,
    months: 6,
    terms: 'Тохирсон нөхцөл',
  })
  const contract = deals + '/' + terms.data.data.id
  const update = (who, action, values = {}) => call(contract, who, 'POST', { action, ...values })
  assert.equal((await update('owner', 'send')).status, 409)
  assert.equal((await update('owner', 'accept')).status, 200)
  const myLeases = async (user) => (await call('/chats/leases', user)).data.data.items
  assert.equal((await myLeases('owner')).length, 0)
  assert.equal((await update('owner', 'send')).status, 200)
  for (const user of ['owner', 'seeker']) {
    const [lease] = await myLeases(user)
    assert.equal(lease.id, terms.data.data.id)
    assert.equal(lease.chat_id, id)
    assert.equal(lease.signed, 0)
  }
  assert.equal((await update('seeker', 'fill', { name: 'Нэр' })).status, 403)
  await DB.exec(
    "UPDATE user SET emailVerified=1,phoneNumberVerified=1; UPDATE chats SET identity_state='shared';" +
      " DELETE FROM identity_verifications WHERE user_id='seeker'",
  )
  for (const who of ['owner', 'seeker']) {
    await DB.prepare("INSERT OR REPLACE INTO identity_verifications VALUES (?,'liveness',?,?)")
      .bind(who, Date.now(), Date.now() + 60000)
      .run()
    // Seeker-т ДАН байхгүй: 5-аас 3 (60%) хангахад хангалттай гэдгийг шалгана.
    if (who === 'owner')
      await DB.prepare("INSERT INTO identity_verifications VALUES (?,'dan',?,?)")
        .bind(who, Date.now(), Date.now() + 60000)
        .run()
    if (who === 'owner') assert.equal((await call(contract, 'owner')).status, 403)
  }
  assert.equal((await update('seeker', 'fill', { name: 'Түрээслэгч' })).status, 200)
  assert.equal((await update('seeker', 'fill', { name: 'Давтан' })).status, 409)
  assert.equal((await call('/chats/escrows', 'owner')).data.data.length, 0)
  const png =
    'data:image/png;base64,' +
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  assert.equal((await update('owner', 'sign', { signature: png })).status, 409)
  assert.equal((await update('seeker', 'sign', { signature: 'data:image/png;base64,AAAA' })).status, 422)
  assert.equal((await update('seeker', 'sign', { signature: png })).status, 200)
  assert.equal((await update('seeker', 'sign', { signature: png })).status, 409)
  assert.equal((await update('owner', 'fill', { name: 'Эзэмшигч' })).status, 200)
  assert.equal((await myLeases('owner'))[0].signed, 0)
  assert.equal((await update('owner', 'sign', { signature: png })).status, 200)
  for (const user of ['owner', 'seeker']) {
    const [lease] = await myLeases(user)
    assert.equal(lease.signed, 1)
    assert.equal(lease.id, terms.data.data.id)
    assert.equal(lease.rent, 720000)
    assert.equal(lease.start_date, date)
    assert.ok(lease.expires > date)
  }
  const signed = (await call(contract, 'owner')).data.data
  assert.equal(signed.seeker_signature, png)
  assert.equal(signed.owner_signature, png)
  assert.equal((await call(contract, 'owner')).data.data.seeker_name, 'Түрээслэгч')
  assert.equal((await call(contract, 'other')).status, 404)
  assert.equal((await call('/chats/escrows', 'owner')).data.data[0].deposit, 500000)
  assert.equal((await call('/chats/escrows', 'other')).data.data.length, 0)
  const log = (await call('/chats/' + id + '/messages', 'owner')).data.data
  assert.equal(log.at(-1).deal_status, 'completed')
  assert.equal(log.filter((m) => m.deal_id === terms.data.data.id && m.latest_deal).length, 1)
  for (const proposal of [next, terms]) {
    const history = log.filter((m) => m.deal_id === proposal.data.data.id)
    assert.deepEqual(
      history.filter((m) => m.deal_proposal),
      [history[0]],
    )
    assert.equal(history[0].latest_deal, 0)
  }

  const deal = terms.data.data.id
  const end = (user, body) => call('/chats/' + id + '/leases/' + deal + '/ending', user, 'POST', body)
  const endRequest = { action: 'request', date, reason: 'Moving', refund: 250000 }
  assert.equal((await call('/chats/leases', 'other')).data.data.items.length, 0)
  assert.equal((await end('other', endRequest)).status, 404)
  assert.equal((await end('owner', { ...endRequest, refund: 500001 })).status, 409)
  const firstEnd = (await end('owner', endRequest)).data.data.id
  assert.equal((await end('owner', { action: 'accept', requestId: firstEnd })).status, 409)
  assert.equal((await end('seeker', { action: 'cancel', requestId: firstEnd })).status, 409)
  assert.equal((await end('owner', { action: 'cancel', requestId: firstEnd })).status, 200)
  const secondEnd = (await end('owner', endRequest)).data.data.id
  assert.equal((await end('seeker', { action: 'decline', requestId: secondEnd })).status, 200)
  const requestId = (await end('owner', endRequest)).data.data.id
  assert.equal((await end('seeker', { action: 'accept', requestId: firstEnd })).status, 409)
  assert.equal((await end('seeker', { action: 'accept', requestId })).status, 200)
  assert.equal((await call('/chats/leases', 'seeker')).data.data.items[0].state, 'accepted')
  assert.equal((await call('/chats/escrows', 'owner')).data.data[0].refund, 250000)
  const block = '/chats/' + id + '/block'
  assert.equal((await call(block, 'other', 'PUT')).status, 404)
  assert.equal((await call(block, 'owner', 'PUT')).status, 200)
  assert.equal((await call(block, 'owner', 'PUT')).status, 200)
  for (const user of ['owner', 'seeker']) {
    assert.equal((await call('/chats', user)).data.data[0].blocked, 1)
    assert.equal((await call('/chats/' + id + '/messages', user, 'POST', { body: 'test' })).status, 404)
  }
  assert.equal((await call('/chats', 'seeker', 'POST', { listingId })).status, 403)
  const thread = async (user) => (await call('/chats', user)).data.data[0]
  assert.equal((await call('/chats/blocks', 'owner')).data.data[0].id, id)
  assert.equal((await call('/chats/blocks', 'seeker')).data.data.length, 0)
  assert.equal((await thread('seeker')).blocked_by_me, 0)
  assert.equal((await thread('owner')).blocked_by_me, 1)
  assert.equal((await call(block, 'other', 'DELETE')).status, 404)
  await call(block, 'seeker', 'PUT')
  assert.equal((await call(block, 'owner', 'DELETE')).status, 200)
  assert.equal((await thread('owner')).blocked, 1)
  assert.equal((await thread('owner')).blocked_by_me, 0)
  assert.equal((await call(block, 'seeker', 'DELETE')).status, 200)
  assert.equal((await thread('owner')).blocked, 0)
  assert.equal((await call('/chats/' + id + '/messages', 'owner')).status, 200)
})
