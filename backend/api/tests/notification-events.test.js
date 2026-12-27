import assert from 'node:assert/strict'
import { test } from 'node:test'
import { testDatabase } from './d1.js'
import { processActivity } from '../src/features/notifications/service.js'
import { scheduleMeetingReminders } from '../src/features/notifications/events.js'

async function fixture(t) {
  const DB = testDatabase()
  t.after(() => DB.close())
  const now = Date.now()
  for (const id of ['owner', 'seeker', 'outside'])
    await DB.prepare('INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,1,?,?)')
      .bind(id, id, `${id}@test.invalid`, new Date(now).toISOString(), new Date(now).toISOString())
      .run()
  await DB.prepare(
    `INSERT INTO listings(id,owner_id,kind,status,title,description,district,price,available,
      created_at,updated_at,conditions)
    VALUES ('room','owner','rooms','draft','Шинэ өрөө','Тухтай гэр Хан-Уулд',
      'Хан-Уул',500000,'2026-12-20',?,?,'["wifi","pet_friendly"]')`,
  )
    .bind(now, now)
    .run()
  await DB.prepare(
    `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at)
      VALUES ('chat','room','seeker','owner',?,?)`,
  )
    .bind(now, now)
    .run()
  return { DB, now }
}

test('accepted meetings create one reminder per participant and suppress cancelled or expired delivery', async (t) => {
  const { DB, now } = await fixture(t)
  await DB.prepare("INSERT INTO chat_meetings VALUES ('meeting','chat','owner',?,'','accepted',?)")
    .bind(now + 1800000, now)
    .run()
  await scheduleMeetingReminders(DB, now)
  await scheduleMeetingReminders(DB, now)
  assert.equal(
    (await DB.prepare("SELECT count(*) AS n FROM activity_outbox WHERE kind='reminder'").first()).n,
    2,
  )
  await processActivity({ DB }, 'reminder:meeting:owner')
  await processActivity({ DB }, 'reminder:meeting:owner')
  assert.equal(
    (await DB.prepare("SELECT count(*) AS n FROM activity_notifications WHERE kind='reminder'").first()).n,
    1,
  )
  await DB.prepare("UPDATE chat_meetings SET status='rejected' WHERE id='meeting'").run()
  await processActivity({ DB }, 'reminder:meeting:seeker')
  assert.equal(
    (await DB.prepare("SELECT count(*) AS n FROM activity_notifications WHERE kind='reminder'").first()).n,
    1,
  )
})

test('new listing alerts respect saved criteria, opt-in, ownership and retry deduplication', async (t) => {
  const { DB, now } = await fixture(t)
  for (const [id, query] of [
    ['owner', ''],
    ['seeker', 'өрөө'],
    ['outside', 'байхгүй'],
  ])
    await DB.prepare(
      `
    INSERT INTO search_preferences(user_id,looking_for,districts,min_price,max_price,
      matching_notifications,updated_at,query,conditions,pets)
    VALUES (?,'rooms','["Хан-Уул"]',100000,600000,1,?,?,'["Wi-Fi"]',1)
  `,
    )
      .bind(id, now - 1000, query)
      .run()
  await DB.prepare("UPDATE listings SET status='published' WHERE id='room'").run()
  const publication = await DB.prepare("SELECT id FROM activity_outbox WHERE kind='publication'").first()
  await processActivity({ DB }, publication.id)
  await processActivity({ DB }, publication.id)
  const { results } = await DB.prepare("SELECT * FROM activity_outbox WHERE kind='matching'").all()
  assert.equal(results.length, 1)
  assert.equal(results[0].recipient_id, 'seeker')
  await processActivity({ DB }, results[0].id)
  assert.equal(
    (await DB.prepare("SELECT count(*) AS n FROM activity_notifications WHERE kind='matching'").first()).n,
    1,
  )
  await DB.prepare("UPDATE search_preferences SET matching_notifications=0 WHERE user_id='seeker'").run()
  await DB.prepare(
    `INSERT INTO activity_outbox(id,kind,recipient_id,listing_id,occurred_at)
      VALUES ('opted-out','matching','seeker','room',?)`,
  )
    .bind(now)
    .run()
  await processActivity({ DB }, 'opted-out')
  assert.equal(await DB.prepare("SELECT 1 FROM activity_notifications WHERE id='opted-out'").first(), null)
})

test('email delivery excludes private chat content and records the successful channel', async (t) => {
  const { DB, now } = await fixture(t)
  await DB.prepare("INSERT INTO activity_preferences VALUES ('seeker','matching',1,1,0)").run()
  await DB.prepare(
    `INSERT INTO search_preferences(user_id,looking_for,matching_notifications,updated_at)
      VALUES ('seeker','rooms',1,?)`,
  )
    .bind(now)
    .run()
  await DB.prepare("UPDATE listings SET status='published' WHERE id='room'").run()
  await DB.prepare(
    `INSERT INTO activity_outbox(id,kind,recipient_id,listing_id,occurred_at)
      VALUES ('mail','matching','seeker','room',?)`,
  )
    .bind(now)
    .run()
  const sent = []
  const env = {
    DB,
    APP_ORIGIN: 'https://hamtry.test',
    ACTIVITY_EMAIL_FROM: 'alerts@hamtry.test',
    ACTIVITY_EMAIL: { send: async (message) => sent.push(message) },
  }
  await processActivity(env, 'mail')
  await processActivity(env, 'mail')
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, 'seeker@test.invalid')
  assert.ok(sent[0].text.includes('/#notifications'))
  assert.ok(!sent[0].text.includes('Тухтай'))
})

test('Resend retries the same event and marks delivery only after acceptance', async (t) => {
  const { DB, now } = await fixture(t)
  await DB.prepare("INSERT INTO activity_preferences VALUES ('seeker','matching',1,1,0)").run()
  await DB.prepare(
    `INSERT INTO search_preferences(user_id,looking_for,matching_notifications,updated_at)
  VALUES ('seeker','rooms',1,?)`,
  )
    .bind(now)
    .run()
  await DB.prepare("UPDATE listings SET status='published' WHERE id='room'").run()
  await DB.prepare(
    `INSERT INTO activity_outbox(id,kind,recipient_id,listing_id,occurred_at)
  VALUES ('retry','matching','seeker','room',?)`,
  )
    .bind(now)
    .run()
  const env = {
    DB,
    APP_ORIGIN: 'https://hamtry.test',
    RESEND_FROM: 'support@hamtry.test',
    RESEND_API_KEY: 'test',
  }
  const sent = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const message = JSON.parse(options.body)
    assert.deepEqual(message.to, ['seeker@test.invalid'])
    assert.ok(!JSON.stringify(message).includes('Тухтай'))
    assert.ok(message.template.variables.ACTION_URL.endsWith('/#notifications'))
    sent.push(options.headers.get('Idempotency-Key'))
    return sent.length === 1 ? new Response(null, { status: 429 }) : Response.json({ id: 'accepted' })
  })
  await assert.rejects(processActivity(env, 'retry'), /429/)
  await processActivity(env, 'retry')
  await processActivity(env, 'retry')
  assert.deepEqual(sent, ['notification/retry', 'notification/retry'])
})
