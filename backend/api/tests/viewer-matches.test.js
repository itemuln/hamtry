import test from 'node:test'
import assert from 'node:assert/strict'
import { testDatabase } from './d1.js'
import { viewerMatches } from '../src/features/activity/viewer-matches.js'
import { getChats, startChat } from '../src/features/chat/service.js'

test('ranks distinct room viewers and lets only the owner start a viewer chat', async (t) => {
  const db = testDatabase()
  t.after(() => db.close())
  for (const id of ['owner', 'outsider', 'unseen', 'full', 'partial', 'third', 'fourth', 'fifth', 'sixth']) {
    await db
      .prepare("INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,'','')")
      .bind(id, id, id + '@test.invalid')
      .run()
  }
  for (const id of ['room-a', 'room-b']) {
    await db
      .prepare(
        `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,available,
          conditions,created_at,updated_at)
       VALUES (?,'owner','rooms','published','Өрөө','Гэрэлтэй','Хан-Уул',700000,'2026-12-20','["wifi"]',1,1)`,
      )
      .bind(id)
      .run()
  }
  for (const viewer of ['unseen', 'full', 'partial', 'third', 'fourth', 'fifth', 'sixth']) {
    await db
      .prepare(
        `INSERT INTO search_preferences (user_id,looking_for,districts,max_price,conditions,updated_at)
       VALUES (?,'rooms','["Хан-Уул"]',?, '["Wi-Fi"]',1)`,
      )
      .bind(viewer, viewer === 'partial' || viewer === 'sixth' ? 600000 : 800000)
      .run()
    if (viewer === 'unseen') continue
    await db
      .prepare('INSERT INTO listing_daily_viewers VALUES (?,?,?)')
      .bind('room-a', viewer === 'sixth' ? '2026-12-15' : '2026-12-16', viewer)
      .run()
  }
  await db.prepare("INSERT INTO listing_daily_viewers VALUES ('room-b','2026-12-17','full')").run()

  await db
    .prepare(
      `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,available,
          conditions,demo,created_at,updated_at)
     VALUES ('demo-room','owner','rooms','archived','Демо','Тайлбар','Хан-Уул',700000,'2026-12-20','["wifi"]',1,1,1)`,
    )
    .run()
  await db.prepare("INSERT INTO listing_daily_viewers VALUES ('demo-room','2026-12-18','unseen')").run()
  assert.equal(
    (await viewerMatches(db, 'owner')).some(({ listingId }) => listingId === 'demo-room'),
    false,
  )

  await db
    .prepare(
      `INSERT INTO profiles (user_id,bio,occupation,highlights,interests,avatar_key,updated_at)
     VALUES ('full','Тайван','Оюутан','{"city":"УБ"}','["coffee"]','avatars/full.webp',1)`,
    )
    .run()
  const matches = await viewerMatches(db, 'owner')
  assert.deepEqual(matches[0].profile, {
    bio: 'Тайван',
    occupation: 'Оюутан',
    values: { city: 'УБ' },
    interests: ['coffee'],
    photo: '/api/v1/me/viewer-matches/full/avatar',
    phoneVerified: false,
    emailVerified: false,
  })
  assert.equal(matches[1].profile.occupation, '')
  assert.deepEqual(
    matches.map(({ score }) => score),
    [100, 100, 100, 100, 66],
  )
  assert.equal(matches[0].viewerId, 'full')
  assert.equal(matches[0].listingId, 'room-b')
  assert.equal(matches[0].name, null)
  assert.equal(matches.at(-1).viewerId, 'partial')
  assert.deepEqual(await viewerMatches(db, 'outsider'), [])
  assert.deepEqual(await startChat(db, 'room-b', 'outsider', null, 'full'), { error: 'NOT_FOUND' })
  assert.deepEqual(await startChat(db, 'room-b', 'owner', null, 'unseen'), { error: 'NOT_FOUND' })

  const chat = await startChat(db, 'room-b', 'owner', null, 'full')
  assert.deepEqual(await startChat(db, 'room-b', 'owner', null, 'full'), chat)
  const [first] = await viewerMatches(db, 'owner')
  assert.equal(first.chatId, chat.data.id)
  assert.equal(first.name, 'full')
  assert.equal(first.profile.photo, '/api/v1/me/viewer-matches/full/avatar')
  assert.equal((await getChats(db, 'owner'))[0].incoming_request, 0)
  await db
    .prepare(
      `INSERT INTO chats (id,listing_id,seeker_id,owner_id,initiator_id,created_at,updated_at)
     VALUES ('demo-chat','demo-room','unseen','owner','owner',1,1)`,
    )
    .run()
  assert.equal((await viewerMatches(db, 'owner')).at(-1).viewerId, 'partial')
  await db.prepare("UPDATE listings SET status='archived' WHERE id IN ('room-a','room-b')").run()
  const [demo] = await viewerMatches(db, 'owner')
  assert.equal(demo.chatId, 'demo-chat')
  assert.equal(demo.score, 100)
  assert.equal(await db.prepare("SELECT 1 FROM activity_outbox WHERE kind='inquiry'").first(), null)
})

test('a viewer whose saved search sets no criteria fits every room', async (t) => {
  const db = testDatabase()
  t.after(() => db.close())
  for (const id of ['owner', 'open']) {
    await db
      .prepare("INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,'','')")
      .bind(id, id, id + '@test.invalid')
      .run()
  }
  await db
    .prepare(
      `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,available,
          conditions,created_at,updated_at)
       VALUES ('room','owner','rooms','published','Өрөө','Гэрэлтэй','Баянгол',200000,'2026-12-20','[]',1,1)`,
    )
    .run()
  await db
    .prepare(
      `INSERT INTO search_preferences (user_id,looking_for,districts,max_price,conditions,updated_at)
       VALUES ('open','rooms','[]',0,'[]',1)`,
    )
    .run()
  await db.prepare("INSERT INTO listing_daily_viewers VALUES ('room','2026-12-17','open')").run()
  const [match] = await viewerMatches(db, 'owner')
  assert.equal(match.viewerId, 'open')
  assert.equal(match.score, 100)
  assert.equal(match.name, null)
  await db
    .prepare(
      `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,available,
          conditions,created_at,updated_at)
       VALUES ('me','open','roommates','published','Erdenetuya','Цэвэрч оюутан','Баянгол',1,'2026-12-20','[]',1,1)`,
    )
    .run()
  const [named] = await viewerMatches(db, 'owner')
  assert.equal(named.name, 'Erdenetuya')
  assert.equal(named.profile.bio, 'Цэвэрч оюутан')
  assert.equal(named.chatId, null)
  await db
    .prepare(
      `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at)
     VALUES ('earlier','me','owner','open',1,1)`,
    )
    .run()
  assert.equal((await viewerMatches(db, 'owner'))[0].chatId, 'earlier')
  await db
    .prepare(
      `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at)
     VALUES ('empty','room','open','owner',2,2)`,
    )
    .run()
  await db
    .prepare(
      `INSERT INTO chat_messages (id,chat_id,sender_id,body,created_at)
     VALUES ('m','earlier','open','Сайн уу',1)`,
    )
    .run()
  assert.equal((await viewerMatches(db, 'owner'))[0].chatId, 'earlier')
})
