import test from 'node:test'
import assert from 'node:assert/strict'
import { greetListing } from '../src/features/discovery/service.js'
import { testDatabase } from './d1.js'
import { setPeerBlock } from '../src/features/chat/service.js'

for (const kind of ['rooms', 'roommates']) {
  test(kind + ' swipe sends Hi once and respects verification and ownership', async (t) => {
    const db = testDatabase()
    t.after(() => db.close())
    for (const id of ['owner', 'seeker']) {
      await db
        .prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,1,1)')
        .bind(id, id, id + '@example.com')
        .run()
    }
    await db
      .prepare(
        `INSERT INTO listings
      (id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
      VALUES ('listing','owner',?,'published','Title','Description','Баянгол',600000,'2027-01-01',1,1)`,
      )
      .bind(kind)
      .run()
    const swipe = (id, authorize) => greetListing(db, 'listing', id, authorize)
    assert.equal((await swipe('owner')).error, 'SELF_CHAT')
    if (kind === 'roommates') {
      assert.equal((await swipe('seeker')).error, 'DISCOVERY_ROOM_REQUIRED')
      await db
        .prepare(
          `INSERT INTO listings
        (id,owner_id,kind,status,title,description,district,price,available,created_at,updated_at)
        VALUES ('own-room','seeker','rooms','draft','Room','Description','Баянгол',600000,'2027-01-01',1,1)`,
        )
        .run()
      assert.equal((await swipe('seeker')).error, 'DISCOVERY_ROOM_REQUIRED')
      await db.prepare("UPDATE listings SET status='published' WHERE id='own-room'").run()
    }
    await assert.rejects(
      swipe('seeker', () => {
        throw Error('unverified')
      }),
      /unverified/,
    )
    assert.equal((await db.prepare('SELECT count(*) n FROM chats').first()).n, 0)
    const { data } = await swipe('seeker')
    assert.equal(data.created, true)
    assert.deepEqual((await swipe('seeker')).data, { chatId: data.chatId, created: false })
    const rows = await db.prepare('SELECT body,sender_id FROM chat_messages').all()
    assert.equal(rows.results.length, 1)
    assert.equal(rows.results[0].body, 'Hi')
    assert.equal(rows.results[0].sender_id, 'seeker')
    assert.ok(await setPeerBlock(db, data.chatId, 'owner', true))
    assert.equal((await swipe('seeker')).error, 'CHAT_BLOCKED')
    assert.equal((await db.prepare('SELECT count(*) n FROM chat_messages').first()).n, 1)
    assert.ok(await setPeerBlock(db, data.chatId, 'owner', false))
    assert.deepEqual((await swipe('seeker')).data, { chatId: data.chatId, created: false })
    await db.prepare("UPDATE listings SET status='archived'").run()
    assert.equal((await swipe('seeker')).error, 'NOT_FOUND')
  })
}
