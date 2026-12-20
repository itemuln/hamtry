import { resendReady } from '../resend.js'
import { z } from 'zod'
import { validPushEndpoint } from '../web-push.js'
import { noContent, notFound, sendData, userId } from '../utils/common.js'
import { ERROR, problem } from '../utils/errors.js'
import { rateLimit } from './account-policy.js'
import { jsonBody } from '../utils/validation.js'
import { viewerMatches } from './viewer-matches.js'

import { notificationKinds } from '../notification-events.js'
export { notificationKinds }
const preferencesSchema = z
  .object({
    inApp: z.boolean(),
    email: z.boolean(),
    push: z.boolean(),
  })
  .strict()
const pushSchema = z
  .object({
    endpoint: z.url().max(1000),
    keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}$/), auth: z.string().regex(/^[\w-]{22}$/) }),
  })
  .strict()
const endpointSchema = z.object({ endpoint: z.url().max(1000) }).strict()

function reportsRange(query) {
  const today = new Date().toISOString().slice(0, 10)
  const end = query.end || today
  const start = query.start || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
  const valid = (day) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  if (
    !valid(start) ||
    !valid(end) ||
    start > end ||
    end > today ||
    Date.parse(end) - Date.parse(start) > 89 * 86400000
  )
    return null
  return { start, end }
}

export function registerActivity(v1, requireUser) {
  v1.post('/listings/:id/views', requireUser, rateLimit('listing-view', 90, 60), async (c) => {
    const now = Date.now(),
      id = userId(c)
    await c.env.DB.prepare(
      `
      INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,occurred_at)
      SELECT ?, 'view',owner_id,?,id,? FROM listings
      WHERE id=? AND kind='rooms' AND status='published' AND owner_id<>? AND demo=0
      ON CONFLICT(id) DO NOTHING
    `,
    )
      .bind(
        `view:${c.req.param('id')}:${id}:${new Date(now).toISOString().slice(0, 10)}`,
        id,
        now,
        c.req.param('id'),
        id,
      )
      .run()
    return noContent(c)
  })

  v1.get('/me/viewer-matches', requireUser, async (c) =>
    sendData(c, await viewerMatches(c.env.DB, userId(c))),
  )

  v1.get('/me/analytics', requireUser, async (c) => {
    const id = userId(c),
      db = c.env.DB
    if (!(await db.prepare('SELECT 1 FROM advertiser_profiles WHERE user_id=?').bind(id).first()))
      return problem(c, 403, ERROR.ADVERTISER_REQUIRED)
    const range = reportsRange(c.req.query())
    if (!range) return problem(c, 422, ERROR.INVALID_QUERY)
    const listing = c.req.query('listing') || null
    if (
      listing &&
      !(await db
        .prepare("SELECT 1 FROM listings WHERE id=? AND owner_id=? AND kind='rooms'")
        .bind(listing, id)
        .first())
    )
      return notFound(c)
    const { start, end } = range
    const [daily, unique] = await db.batch([
      db
        .prepare(
          `
        SELECT a.day,SUM(a.views) AS views,SUM(a.saves) AS saves,SUM(a.inquiries) AS inquiries,MAX(l.demo) AS demo
        FROM listing_activity_daily a JOIN listings l ON l.id=a.listing_id
        WHERE l.owner_id=?1 AND l.kind='rooms' AND (?2 IS NULL OR l.id=?2) AND a.day BETWEEN ?3 AND ?4
        GROUP BY a.day ORDER BY a.day
      `,
        )
        .bind(id, listing, start, end),
      db
        .prepare(
          `
        SELECT COUNT(DISTINCT v.user_id) AS visitors FROM listing_daily_viewers v
        JOIN listings l ON l.id=v.listing_id
        WHERE l.owner_id=?1 AND l.kind='rooms' AND (?2 IS NULL OR l.id=?2) AND v.day BETWEEN ?3 AND ?4
      `,
        )
        .bind(id, listing, start, end),
    ])
    return sendData(c, {
      ...range,
      daily: daily.results.map(({ day, views, saves, inquiries }) => ({ day, views, saves, inquiries })),
      uniqueVisitors: unique.results[0].visitors,
      includesDemo: daily.results.some((row) => row.demo),
    })
  })

  v1.get('/me/notifications', requireUser, async (c) => {
    const id = userId(c),
      db = c.env.DB
    const [items, count] = await db.batch([
      db
        .prepare(
          `
        SELECT n.id,n.kind,n.listing_id AS listingId,n.chat_id AS chatId,n.created_at AS createdAt,
               COALESCE(n.read_at,
                 CASE WHEN n.kind='message' AND r.message_at>=n.created_at THEN r.message_at END) AS readAt,
               n.starts_at AS startsAt,l.title,m.body AS messageBody
        FROM activity_notifications n LEFT JOIN listings l ON l.id=n.listing_id
        LEFT JOIN chat_messages m ON n.kind='message' AND n.id='message:'||m.id
        LEFT JOIN chat_read_receipts r ON r.chat_id=n.chat_id AND r.user_id=n.user_id
        WHERE n.user_id=? ORDER BY n.created_at DESC,n.id DESC LIMIT 50
      `,
        )
        .bind(id),
      db
        .prepare(
          `
        SELECT COUNT(*) AS unread FROM activity_notifications n
        WHERE n.user_id=? AND n.read_at IS NULL
          AND NOT (n.kind='message' AND EXISTS (
            SELECT 1 FROM chat_read_receipts r
            WHERE r.chat_id=n.chat_id AND r.user_id=n.user_id AND r.message_at>=n.created_at
          ))
      `,
        )
        .bind(id),
    ])
    return sendData(c, { items: items.results, unread: count.results[0].unread })
  })
  v1.put('/me/notifications/:id/read', requireUser, async (c) => {
    const result = await c.env.DB.prepare(
      `
      UPDATE activity_notifications SET read_at=COALESCE(read_at,?) WHERE user_id=? AND id=?
    `,
    )
      .bind(Date.now(), userId(c), c.req.param('id'))
      .run()
    return result.meta.changes ? noContent(c) : notFound(c)
  })
  v1.get('/me/notification-preferences', requireUser, async (c) => {
    const { results } = await c.env.DB.prepare('SELECT * FROM activity_preferences WHERE user_id=?')
      .bind(userId(c))
      .all()
    const byKind = new Map(results.map((row) => [row.kind, row]))
    return sendData(c, {
      emailAvailable: c.env.ACTIVITY_MAILER_ENABLED === 'true' || resendReady(c.env),
      pushKey: c.env.ACTIVITY_PUSH_KEY || null,
      categories: notificationKinds.map((kind) => {
        const row = byKind.get(kind)
        return {
          kind,
          inApp: row ? Boolean(row.in_app) : true,
          email: Boolean(row?.email),
          push: Boolean(row?.push),
        }
      }),
    })
  })
  v1.put('/me/notification-preferences/:kind', requireUser, async (c) => {
    const kind = c.req.param('kind')
    if (!notificationKinds.includes(kind)) return notFound(c)
    const values = await jsonBody(c, preferencesSchema)
    if (
      values.email &&
      !(await c.env.DB.prepare('SELECT 1 FROM user WHERE id=? AND emailVerified=1').bind(userId(c)).first())
    )
      return problem(c, 422, ERROR.INVALID_FIELD)
    if (values.push && !c.env.ACTIVITY_PUSH_KEY) return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
    await c.env.DB.prepare(
      `
      INSERT INTO activity_preferences(user_id,kind,in_app,email,push) VALUES (?,?,?,?,?)
      ON CONFLICT(user_id,kind) DO UPDATE SET in_app=excluded.in_app,email=excluded.email,push=excluded.push
    `,
    )
      .bind(userId(c), kind, Number(values.inApp), Number(values.email), Number(values.push))
      .run()
    return noContent(c)
  })
  v1.put('/me/push-device', requireUser, rateLimit('push-device', 10, 60), async (c) => {
    if (!c.env.ACTIVITY_PUSH_KEY) return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
    const { endpoint, keys } = await jsonBody(c, pushSchema)
    if (!validPushEndpoint(endpoint)) return problem(c, 422, ERROR.INVALID_FIELD)
    const saved = await c.env.DB.prepare(
      `
      INSERT INTO notification_push_devices(endpoint,user_id,p256dh,auth,created_at)
      SELECT ?1,?2,?3,?4,?5 WHERE
        (SELECT COUNT(*) FROM notification_push_devices WHERE user_id=?2 AND endpoint<>?1)<10
      ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,
        auth=excluded.auth,created_at=excluded.created_at
    `,
    )
      .bind(endpoint, userId(c), keys.p256dh, keys.auth, Date.now())
      .run()
    return saved.meta.changes ? noContent(c) : problem(c, 409, ERROR.SAVED_LIMIT)
  })
  v1.delete('/me/push-device', requireUser, async (c) => {
    const { endpoint } = await jsonBody(c, endpointSchema)
    await c.env.DB.prepare('DELETE FROM notification_push_devices WHERE user_id=? AND endpoint=?')
      .bind(userId(c), endpoint)
      .run()
    return noContent(c)
  })
}
