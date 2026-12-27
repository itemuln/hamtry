import { z } from 'zod'
import { userId, sendData, notFound, noContent } from '../../utils/common.js'
import { jsonBody } from '../../utils/validation.js'
import { ERROR, problem } from '../../utils/errors.js'
import { inspectImage } from '../../utils/image-validation.js'
import { rateLimit } from '../../auth/account-policy.js'

const fields = [
  'decade',
  'dreamPlace',
  'pets',
  'school',
  'skill',
  'favoriteSong',
  'funFact',
  'timeSpent',
  'bookTitle',
  'languages',
  'passion',
  'city',
]
const interests = z.enum([
  'food',
  'outdoors',
  'coffee',
  'shopping',
  'music',
  'photography',
  'walking',
  'movies',
  'museums',
  'culture',
  'cooking',
  'reading',
  'architecture',
  'history',
  'animals',
  'fitness',
])
const detailsSchema = z
  .object({
    values: z
      .object(Object.fromEntries(fields.map((key) => [key, z.string().trim().max(160).optional()])))
      .strict(),
    interests: z
      .array(interests)
      .max(5)
      .refine((items) => new Set(items).size === items.length),
  })
  .strict()

async function avatar(c, key) {
  if (!key) return notFound(c)
  if (!c.env.PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
  const object = await c.env.PHOTOS.get(key)
  if (!object) return notFound(c)
  return new Response(object.body, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export function registerProfileDetails(app, requireUser) {
  app.put('/me/details', requireUser, rateLimit('profile-edit', 30, 60), async (c) => {
    const details = await jsonBody(c, detailsSchema)
    await c.env.DB.prepare(
      `INSERT INTO profiles(user_id,highlights,interests,updated_at) VALUES (?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET highlights=excluded.highlights,
        interests=excluded.interests,updated_at=excluded.updated_at`,
    )
      .bind(userId(c), JSON.stringify(details.values), JSON.stringify(details.interests), Date.now())
      .run()
    return sendData(c, details)
  })

  // Зургийн түлхүүрийг хөтөч рүү дамжуулахгүй. Хүсэлт бүрд ярианы зөвшөөрлийг шалгана.
  app.get('/chats/:chatId/avatar', requireUser, async (c) => {
    const row = await c.env.DB.prepare(
      `SELECT p.avatar_key FROM chats c JOIN profiles p
      ON p.user_id=CASE WHEN c.owner_id=?1 THEN c.seeker_id ELSE c.owner_id END
      WHERE c.id=?2 AND (c.owner_id=?1 OR (c.seeker_id=?1 AND c.identity_state='shared'))`,
    )
      .bind(userId(c), c.req.param('chatId'))
      .first()
    return avatar(c, row?.avatar_key)
  })
  // Зар эзэмшигч өөрийн өрөөний зарыг үзсэн хүний профайл зургийг тохирох сонирхогчдод харна.
  app.get('/me/viewer-matches/:viewerId/avatar', requireUser, async (c) => {
    const row = await c.env.DB.prepare(
      `SELECT p.avatar_key FROM profiles p WHERE p.user_id=?2 AND EXISTS (
        SELECT 1 FROM listing_daily_viewers v JOIN listings l ON l.id=v.listing_id
        WHERE v.user_id=?2 AND l.owner_id=?1 AND l.kind='rooms')`,
    )
      .bind(userId(c), c.req.param('viewerId'))
      .first()
    return avatar(c, row?.avatar_key)
  })
  app.get('/me/avatar', requireUser, async (c) => {
    const row = await c.env.DB.prepare('SELECT avatar_key FROM profiles WHERE user_id=?')
      .bind(userId(c))
      .first()
    return avatar(c, row?.avatar_key)
  })

  async function replaceAvatar(c, bytes) {
    const bucket = c.env.PHOTOS
    if (!bucket) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    const id = userId(c),
      key = bytes ? 'avatars/' + crypto.randomUUID() : null
    if (key) await bucket.put(key, bytes)
    let previous
    try {
      const [old] = await c.env.DB.batch([
        c.env.DB.prepare('SELECT avatar_key FROM profiles WHERE user_id=?').bind(id),
        c.env.DB.prepare(
          `INSERT INTO profiles(user_id,avatar_key,updated_at) VALUES (?,?,?)
          ON CONFLICT(user_id) DO UPDATE SET avatar_key=excluded.avatar_key,updated_at=excluded.updated_at`,
        ).bind(id, key, Date.now()),
      ])
      previous = old.results[0]?.avatar_key
    } catch (error) {
      if (key) await bucket.delete(key)
      throw error
    }
    if (previous) await bucket.delete(previous).catch(() => console.warn('avatar_cleanup_failed'))
    return noContent(c)
  }
  app.delete('/me/avatar', requireUser, (c) => replaceAvatar(c, null))
  app.put('/me/avatar', requireUser, rateLimit('avatar', 10, 60), async (c) => {
    const bytes = new Uint8Array(await c.req.arrayBuffer())
    const info = inspectImage(bytes)
    if (info.mime !== 'image/webp' || info.width !== 240 || info.height !== 240)
      return problem(c, 422, ERROR.INVALID_IMAGE)
    return replaceAvatar(c, bytes)
  })
}
