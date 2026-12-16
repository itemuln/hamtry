import { resendReady } from './resend.js'
import { sendWebPush } from './web-push.js'
import { sendNotificationEmail } from './notification-email.js'

import {
  notificationKinds,
  scheduleMeetingReminders,
  scheduleMatchingListings,
  isCurrentNotification,
} from './notification-events.js'
const DAY = 86400000

export async function relayActivity(db, queue) {
  const { results } = await db
    .prepare(
      `
    SELECT id FROM activity_outbox WHERE enqueued_at IS NULL ORDER BY occurred_at,id LIMIT 100
  `,
    )
    .all()
  if (!results.length) return
  // Send first. If marking fails, at-least-once delivery is handled by the projection and delivery keys.
  await queue.sendBatch(results.map(({ id }) => ({ body: { id }, contentType: 'json' })))
  await db.batch(
    results.map(({ id }) =>
      db
        .prepare('UPDATE activity_outbox SET enqueued_at=? WHERE id=? AND enqueued_at IS NULL')
        .bind(Date.now(), id),
    ),
  )
}

async function deliver(db, event, channel, binding, payload) {
  if (
    await db
      .prepare('SELECT 1 FROM activity_delivery WHERE event_id=? AND channel=?')
      .bind(event.id, channel)
      .first()
  )
    return
  const response = await binding.fetch('https://notifications.internal/deliver', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `${event.id}:${channel}` },
    signal: AbortSignal.timeout(10000),
    redirect: 'manual',
    body: JSON.stringify({ kind: event.kind, ...payload }),
  })
  try {
    if (!response.ok) throw new Error(`Delivery status ${response.status}`)
    if (channel === 'push') {
      const { expired = [] } = await response.json()
      const endpoints = payload.devices.filter((device) => expired.includes(device.endpoint))
      if (endpoints.length)
        await db.batch(
          endpoints.map(({ endpoint }) =>
            db
              .prepare('DELETE FROM notification_push_devices WHERE endpoint=? AND user_id=?')
              .bind(endpoint, event.recipient_id),
          ),
        )
    }
  } finally {
    if (!response.bodyUsed) await response.body?.cancel()
  }
  await db
    .prepare('INSERT INTO activity_delivery VALUES (?,?) ON CONFLICT DO NOTHING')
    .bind(event.id, channel)
    .run()
}

async function sendPushToDevices(env, event, devices) {
  for (const device of devices) {
    const delivered = await env.DB.prepare(
      'SELECT 1 FROM activity_push_delivery WHERE event_id=? AND endpoint=?',
    )
      .bind(event.id, device.endpoint)
      .first()
    if (delivered) continue
    const result = await sendWebPush(env, device, event.id)
    if (result === 'expired') {
      await env.DB.prepare('DELETE FROM notification_push_devices WHERE endpoint=? AND user_id=?')
        .bind(device.endpoint, event.recipient_id)
        .run()
    } else {
      await env.DB.prepare(
        `
        INSERT OR IGNORE INTO activity_push_delivery
        SELECT ?,endpoint FROM notification_push_devices WHERE endpoint=? AND user_id=?
      `,
      )
        .bind(event.id, device.endpoint, event.recipient_id)
        .run()
    }
  }
}

export async function processActivity(env, id) {
  const { DB } = env
  const source = await DB.prepare('SELECT * FROM activity_outbox WHERE id=?').bind(id).first()
  if (!source) return
  if (source.kind === 'publication') await scheduleMatchingListings(DB, source)
  await DB.prepare('UPDATE activity_outbox SET processed_at=? WHERE id=? AND processed_at IS NULL')
    .bind(Date.now(), id)
    .run()
  if (!(await isCurrentNotification(DB, source))) return
  const event = await DB.prepare(
    `
    SELECT e.id,e.kind,e.recipient_id,p.email,p.push,u.email AS address,u.emailVerified
    FROM activity_outbox e JOIN user u ON u.id=e.recipient_id
    JOIN activity_preferences p ON p.user_id=e.recipient_id AND p.kind=e.kind
    WHERE e.id=? AND u.suspended_at IS NULL
  `,
  )
    .bind(id)
    .first()
  if (!event || !notificationKinds.includes(event.kind)) return
  // Email content is deliberately generic and never includes chat text or identity data.
  if (event.email && event.emailVerified && !event.address.endsWith('@phone.hamtry.invalid')) {
    if (env.ACTIVITY_MAILER) await deliver(DB, event, 'email', env.ACTIVITY_MAILER, { to: event.address })
    else if (resendReady(env) || (env.ACTIVITY_EMAIL && env.ACTIVITY_EMAIL_FROM))
      await sendNotificationEmail(env, event)
    else throw Error('Email delivery not configured')
  }
  const hasVapid = env.ACTIVITY_PUSH_KEY && env.ACTIVITY_VAPID_SUBJECT && env.ACTIVITY_VAPID_PRIVATE_KEY
  if (event.push && !(env.ACTIVITY_PUSH || hasVapid)) throw Error('Push delivery not configured')
  if (event.push && (env.ACTIVITY_PUSH || hasVapid)) {
    const { results: devices } = await DB.prepare(
      'SELECT endpoint,p256dh,auth FROM notification_push_devices WHERE user_id=?',
    )
      .bind(event.recipient_id)
      .all()
    if (env.ACTIVITY_PUSH && devices.length) await deliver(DB, event, 'push', env.ACTIVITY_PUSH, { devices })
    else if (hasVapid) await sendPushToDevices(env, event, devices)
  }
}

async function prune(db) {
  const cutoff = Date.now() - 120 * DAY
  await db.batch([
    db
      .prepare(
        `DELETE FROM phone_login_codes WHERE phone IN (
          SELECT phone FROM phone_login_codes WHERE expires_at<? LIMIT 500)`,
      )
      .bind(Date.now()),
    db
      .prepare(
        `
      DELETE FROM activity_outbox WHERE id IN (
        SELECT id FROM activity_outbox WHERE processed_at IS NOT NULL AND occurred_at<? LIMIT 500
      )
    `,
      )
      .bind(cutoff),
    db
      .prepare(
        `
      DELETE FROM activity_notifications WHERE id IN (
        SELECT id FROM activity_notifications WHERE created_at<? LIMIT 500
      )
    `,
      )
      .bind(cutoff),
    db
      .prepare(
        `
      DELETE FROM listing_daily_viewers WHERE (listing_id,day,user_id) IN (
        SELECT listing_id,day,user_id FROM listing_daily_viewers WHERE day<? LIMIT 500
      )
    `,
      )
      .bind(new Date(cutoff).toISOString().slice(0, 10)),
  ])
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' || new URL(request.url).pathname !== '/health')
      return new Response(null, { status: 404 })
    await env.DB.prepare('SELECT 1').first()
    return Response.json({ service: 'hamtry-background', status: 'ready' })
  },
  async scheduled(controller, env) {
    await scheduleMeetingReminders(env.DB)
    await relayActivity(env.DB, env.ACTIVITY_QUEUE)
    if (controller.cron === '0 3 * * *') await prune(env.DB)
  },
  async queue(batch, env) {
    for (const message of batch.messages) {
      try {
        if (typeof message.body?.id === 'string') await processActivity(env, message.body.id)
        message.ack()
      } catch {
        console.error(JSON.stringify({ event: 'activity_processing_failed', queueMessageId: message.id }))
        message.retry({ delaySeconds: Math.min(30 * 2 ** message.attempts, 900) })
      }
    }
  },
}
