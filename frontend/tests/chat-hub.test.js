import test from 'node:test'
import assert from 'node:assert/strict'
import { ChatHub } from '../server/workers/chat-hub.js'
import { testDatabase } from '../../backend/api/tests/d1.js'

test('chat hub signals only sockets with active sessions and closes revoked sessions', async t => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const now = new Date().toISOString()
  const expires = new Date(Date.now() + 60000).toISOString()
  await DB.prepare("INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES ('owner','Owner','owner@test.invalid',?,?)").bind(now, now).run()
  await DB.prepare("INSERT INTO session (id,token,expiresAt,createdAt,updatedAt,userId) VALUES ('ok','token',?,?,?,'owner')").bind(expires, now, now).run()
  const sent = [], closed = []
  const socket = id => ({
    deserializeAttachment: () => ({ id, account: 'owner' }),
    send: message => sent.push([id, message]),
    close: code => closed.push([id, code]),
  })
  const hub = new ChatHub({ getWebSockets: () => [socket('ok'), socket('revoked')] }, { DB })
  assert.equal((await hub.fetch(new Request('https://chat-hub/notify', { method: 'POST' }))).status, 204)
  assert.deepEqual(sent, [['ok', 'changed']])
  assert.deepEqual(closed, [['revoked', 1008]])
  assert.equal((await hub.fetch(new Request('https://chat-hub/'))).status, 426)
})

test('socket events require a live session and conversation membership before forwarding', async t => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const now = Date.now(), date = new Date(now).toISOString(), expires = new Date(now + 60000).toISOString()
  const chatId = '10000000-0000-4000-8000-000000000000'
  const messageId = '20000000-0000-4000-8000-000000000000'
  for (const id of ['owner', 'seeker', 'other']) {
    await DB.prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)')
      .bind(id, id, `${id}@test.invalid`, date, date).run()
    await DB.prepare('INSERT INTO session (id,token,userId,createdAt,updatedAt,expiresAt) VALUES (?,?,?,?,?,?)')
      .bind(id, `token-${id}`, id, date, date, expires).run()
  }
  await DB.prepare(`
    INSERT INTO listings(id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
    VALUES ('room','owner','rooms','published','Room','Test room','Хан-Уул',1000,?,?,?)
  `).bind(date.slice(0,10), now, now).run()
  await DB.prepare("INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at) VALUES (?,'room','seeker','owner',?,?)").bind(chatId, now, now).run()
  await DB.prepare("INSERT INTO chat_messages (id,chat_id,sender_id,body,created_at) VALUES (?,?,'owner','Hello',?)")
    .bind(messageId, chatId, now).run()
  const signals = [], received = [], closed = []
  const hub = new ChatHub({}, { DB, CHAT_HUB: { getByName: id => ({
    fetch: async url => {
      signals.push([id, new URL(url).pathname])
      return Response.json({ online: true })
    },
  }) } })
  const connect = account => {
    let session = { id: account, account, window: 0, count: 0, lastTyping: 0 }
    return {
      deserializeAttachment: () => session,
      serializeAttachment: value => { session = value },
      send: value => received.push(JSON.parse(value)),
      close: code => closed.push(code),
    }
  }
  const seeker = connect('seeker')
  const event = (socket, kind, info = {}) => hub.webSocketMessage(socket, JSON.stringify({ kind, chatId, ...info }))
  await event(connect('other'), 'typing')
  await event(seeker, 'typing')
  await event(seeker, 'typing')
  await event(seeker, 'presence')
  await event(seeker, 'read', { messageId })
  await event(seeker, 'read', { messageId })
  assert.deepEqual(signals, [['owner','/typing'], ['owner','/presence'], ['owner','/notify']])
  assert.deepEqual(received, [{ kind: 'presence', chatId, online: true }])
  assert.equal((await DB.prepare("SELECT message_at FROM chat_read_receipts WHERE user_id='seeker'").first()).message_at, now)
  await DB.prepare("DELETE FROM session WHERE id='seeker'").run()
  await event(seeker, 'presence')
  assert.deepEqual(closed, [1008])
})
