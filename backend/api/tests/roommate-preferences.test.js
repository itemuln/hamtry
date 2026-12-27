import test from 'node:test'
import assert from 'node:assert/strict'
import { testDatabase } from './d1.js'
import { preferences } from '../src/features/profiles/controller.js'
import { setPreferences } from '../src/features/profiles/service.js'
import { viewerMatches, roommateFit } from '../src/features/activity/viewer-matches.js'

const base = { lookingFor: 'rooms', districts: [], minPrice: 0, maxPrice: 0, notifications: false }
const wanted = { ageBand: null, ageBands: ['25–29'], interests: ['coffee', 'movies'] }
test('validates optional bands and unique profile interests', () => {
  for (const bad of [
    { ageBand: '14' },
    { interests: ['coffee', 'coffee'] },
    { interests: ['fake'] },
    { ageBands: ['unknown'] },
  ]) {
    assert.equal(preferences.safeParse({ ...base, roommate: { ...wanted, ...bad } }).success, false)
  }
  assert.equal(roommateFit(wanted, null, [], null).breakdown.age, 'unknown')
  assert.equal(roommateFit(wanted, '25–29', ['coffee'], 1).ratio, 2.5 / 3)
})
test('owner preferences survive a browse save and rank distinct viewers without exposing their age band', async (t) => {
  const db = testDatabase()
  t.after(() => db.close())
  for (const id of ['owner', 'a', 'b']) {
    await db
      .prepare("INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,'','')")
      .bind(id, id, id + '@test.invalid')
      .run()
  }
  await setPreferences(db, 'owner', preferences.parse({ ...base, lookingFor: 'roommates', roommate: wanted }))
  assert.deepEqual((await setPreferences(db, 'owner', preferences.parse(base))).roommate, wanted)
  await db
    .prepare(
      `INSERT INTO listings (id,owner_id,kind,status,title,description,district,price,
       available,conditions,created_at,updated_at)
       VALUES ('r','owner','rooms','published','Өрөө','Гэрэлтэй','Баянгол',200000,'2026-12-20','[]',1,1)`,
    )
    .run()
  for (const id of ['a', 'b']) {
    await setPreferences(
      db,
      id,
      preferences.parse({
        ...base,
        roommate: { ageBand: id === 'a' ? '30–39' : '25–29', ageBands: [], interests: [] },
      }),
    )
    await db.prepare("INSERT INTO listing_daily_viewers VALUES ('r','2026-12-17',?)").bind(id).run()
  }
  await db.prepare("INSERT INTO profiles (user_id,interests,updated_at) VALUES ('b','[\"coffee\"]',1)").run()
  const matches = await viewerMatches(db, 'owner')
  assert.deepEqual(
    matches.map((m) => [m.viewerId, m.score]),
    [
      ['b', 75],
      ['a', 0],
    ],
  )
  assert.equal(JSON.stringify(matches).includes('25–29'), false)
  assert.deepEqual(matches[0].breakdown.interests.matched, ['coffee'])
})
