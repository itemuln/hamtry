import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'

test('notification migration retains read state and delivery keys with foreign keys enabled', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys=ON')
  const folder = new URL('../migrations/', import.meta.url)
  for (const name of readdirSync(folder).sort())
    if (name.endsWith('.sql') && name < '0013') db.exec(readFileSync(new URL(name, folder), 'utf8'))
  db.exec(`
    INSERT INTO user(id,name,email,createdAt,updatedAt) VALUES ('u','U','u@test.invalid','2026-12-10','2026-12-10');
    INSERT INTO activity_outbox(id,kind,recipient_id,occurred_at,processed_at) VALUES ('e','message','u',1,2);
    INSERT INTO activity_notifications(id,user_id,kind,created_at,read_at) VALUES ('e','u','message',1,3);
    INSERT INTO activity_preferences VALUES ('u','message',0,1,1);
    INSERT INTO notification_push_devices VALUES ('https://push.test/device','u','key','auth',1);
    INSERT INTO activity_delivery VALUES ('e','email');
    INSERT INTO activity_push_delivery VALUES ('e','https://push.test/device');
  `)
  const tables = [
    'activity_outbox',
    'activity_notifications',
    'activity_preferences',
    'activity_delivery',
    'activity_push_delivery',
  ]
  const previous = tables.map((table) => db.prepare(`SELECT * FROM ${table}`).all())
  db.exec('BEGIN')
  db.exec(readFileSync(new URL('0013_notification_delivery.sql', folder), 'utf8'))
  db.exec('COMMIT')
  for (const [index, table] of tables.entries()) {
    const columns = Object.keys(previous[index][0]).join(',')
    assert.deepEqual(db.prepare(`SELECT ${columns} FROM ${table}`).all(), previous[index])
  }
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
})
