import test from 'node:test'
import assert from 'node:assert/strict'
import { Hono } from 'hono'
import { chatController } from '../src/features/chat/controller.js'
import { registerProfiles } from '../src/features/profiles/controller.js'
import { ApiError, problem } from '../src/utils/errors.js'
import { testDatabase } from './d1.js'

async function fixture(t) {
  const DB = testDatabase()
  t.after(() => DB.close())
  const store = new Map()
  const PHOTOS = {
    async put(key, bytes) {
      store.set(key, bytes)
    },
    async get(key) {
      return store.has(key) ? { body: store.get(key) } : null
    },
    async delete(key) {
      store.delete(key)
    },
  }
  for (const id of ['owner', 'seeker', 'third']) {
    await DB.prepare('INSERT INTO user(id,name,email,createdAt,updatedAt) VALUES (?,?,?,1,1)')
      .bind(id, id, id + '@test.invalid')
      .run()
  }
  await DB.prepare(
    `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,
    available,created_at,updated_at)
    VALUES('room','owner','rooms','published','Title','Text','Хан-Уул',800000,'2027-01-01',1,1)`,
  ).run()
  await DB.prepare(
    `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at)
    VALUES ('chat','room','seeker','owner',1,1)`,
  ).run()
  const app = new Hono()
  const auth = (c, next) => {
    c.set('user', { id: c.req.header('x-user') })
    return next()
  }
  app.onError((e, c) => {
    if (e instanceof ApiError) return problem(c, e.status, e.code)
    throw e
  })
  app.route('/chats', chatController(auth))
  registerProfiles(app, auth)
  const call = (path, user = 'owner', method = 'GET', body) =>
    app.request(
      path,
      {
        headers: { 'x-user': user },
        method,
        body,
      },
      { DB, PHOTOS },
    )
  return { DB, store, call }
}

test('highlights persist per user, avatar access follows owner consent on every read', async (t) => {
  const { call, DB, store } = await fixture(t)
  const details = { values: { city: 'Улаанбаатар' }, interests: ['food', 'fitness'] }
  assert.equal((await call('/me/details', 'owner', 'PUT', JSON.stringify(details))).status, 200)
  const read = async (id) => (await (await call('/me', id)).json()).data.details
  assert.deepEqual(await read('owner'), { ...details, photo: '' })
  assert.deepEqual((await read('seeker')).interests, [])
  assert.equal(
    (await call('/me/details', 'owner', 'PUT', JSON.stringify({ ...details, values: { role: 'admin' } })))
      .status,
    422,
  )
  assert.equal((await call('/me/avatar', 'owner', 'PUT', 'not an image')).status, 422)
  store.set('avatar', 'private')
  await DB.prepare("UPDATE profiles SET avatar_key='avatar' WHERE user_id='owner'").run()
  const url = '/chats/chat/avatar'
  assert.equal((await call(url, 'seeker')).status, 404)
  await call('/chats/chat/identity', 'owner', 'PUT', JSON.stringify({ state: 'shared' }))
  assert.equal(await (await call(url, 'seeker')).text(), 'private')
  assert.equal((await call(url, 'third')).status, 404)
  await call('/chats/chat/identity', 'owner', 'PUT', JSON.stringify({ state: 'private' }))
  assert.equal((await call(url, 'seeker')).status, 404)
  assert.equal((await call('/me/avatar', 'owner', 'DELETE')).status, 204)
  assert.equal(store.size, 0)
})

test('private chat files enforce membership, content checks and idempotency', async (t) => {
  const { call, store } = await fixture(t)
  const url = '/chats/chat/attachments',
    key = crypto.randomUUID()
  const upload = (user, content = 'hello', name = 'note.txt') => {
    const data = new FormData()
    data.set('idempotencyKey', key)
    data.set('file', new File([content], name))
    return call(url, user, 'POST', data)
  }
  assert.equal((await upload('third')).status, 404)
  assert.equal((await upload('owner', 'bad', 'image.png')).status, 422)
  const first = await upload('owner')
  assert.equal(first.status, 201)
  const { data } = await first.json()
  assert.equal(data.attachment_name, 'note.txt')
  assert.equal(data.attachment_key, undefined)
  assert.equal((await upload('owner')).status, 200)
  assert.equal((await upload('owner', 'changed')).status, 409)
  assert.equal(store.size, 1)
  const download = url + '/' + data.id
  assert.equal((await call(download, 'third')).status, 404)
  const file = await call(download, 'seeker')
  assert.equal(await file.text(), 'hello')
  assert.match(file.headers.get('Cache-Control'), /no-store/)
  assert.match(file.headers.get('Content-Disposition'), /^attachment/)
  const list = await (await call('/chats/chat/messages', 'seeker')).json()
  assert.equal(list.data[0].attachment_name, 'note.txt')
  assert.equal(list.data[0].attachment_key, undefined)
})
