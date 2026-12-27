import { scheduleMeetingReminders } from '../features/notifications/events.js'
import { processActivity, relayActivity } from '../features/notifications/service.js'

const DAY = 86400000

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
