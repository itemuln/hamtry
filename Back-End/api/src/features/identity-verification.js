import { sendData, userId } from '../utils/common.js'
import { ERROR, problem } from '../utils/errors.js'
import { rateLimit, verificationStatus } from './account-policy.js'

const MAX_VALIDITY_MS = 90 * 86400000

function provider(env, category) {
  if (category === 'liveness') return [env.LIVENESS_PROVIDER, env.LIVENESS_PROVIDER_ORIGIN]
  if (category === 'dan') return [env.DAN_PROVIDER, env.DAN_PROVIDER_ORIGIN]
  return []
}

// DEMO_DAN=true: ДАН үйлчилгээ холбогдоогүй үед товч дарахад шууд баталгаажна. Жинхэнэ ДАН шалгалт биш.
const danDemo = (env) => env.DEMO_DAN === 'true' && !provider(env, 'dan').every(Boolean)

export function registerIdentityVerification(v1, requireUser) {
  v1.get('/me/verification', requireUser, async (c) => {
    const db = c.env.DB
    const id = userId(c)
    const [status, faceCheck] = await Promise.all([
      verificationStatus(db, id),
      db
        .prepare("SELECT 1 FROM verification_checks WHERE user_id=? AND status='passed' LIMIT 1")
        .bind(id)
        .first(),
    ])
    return sendData(c, {
      email: Boolean(c.get('user').emailVerified),
      liveness: Boolean(status.liveness),
      faceCheckPassed: Boolean(faceCheck),
      dan: Boolean(status.dan),
      livenessAvailable: Boolean(provider(c.env, 'liveness').every(Boolean)),
      danAvailable: Boolean(provider(c.env, 'dan').every(Boolean)) || danDemo(c.env),
      danDemo: danDemo(c.env),
      danRequired: c.env.REQUIRE_DAN === 'true',
    })
  })

  v1.post('/me/verification/:category/:action', requireUser, rateLimit('verification', 8, 300), async (c) => {
    const { category, action } = c.req.param()
    const [binding, origin] = provider(c.env, category)
    if (!['liveness', 'dan'].includes(category) || !['start', 'refresh'].includes(action))
      return problem(c, 404, ERROR.NOT_FOUND)
    if (category === 'dan' && danDemo(c.env)) {
      if (action === 'refresh') return sendData(c, { verified: false })
      const now = Date.now()
      await c.env.DB.prepare(
        `INSERT INTO identity_verifications (user_id,category,verified_at,expires_at) VALUES (?,'dan',?,?)
         ON CONFLICT(user_id,category) DO UPDATE SET verified_at=excluded.verified_at, expires_at=excluded.expires_at`,
      )
        .bind(userId(c), now, now + MAX_VALIDITY_MS)
        .run()
      return sendData(c, { verified: true, demo: true })
    }
    if (!binding || !origin) return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)

    const id = userId(c)
    let result
    try {
      const response = await binding.fetch(`https://verification.internal/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: id }),
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok) return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
      result = await response.json()
    } catch {
      return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
    }

    if (action === 'start') {
      let url
      try {
        url = new URL(result?.url)
      } catch {
        return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
      }
      if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password)
        return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
      return sendData(c, { url: url.href })
    }

    if (result?.accountId !== id) return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
    if (result.status === 'revoked') {
      await c.env.DB.prepare('DELETE FROM identity_verifications WHERE user_id=? AND category=?')
        .bind(id, category)
        .run()
      return sendData(c, { verified: false })
    }
    if (result.status === 'pending' || result.status === 'failed') return sendData(c, { verified: false })
    const now = Date.now()
    if (result.status !== 'verified' || !Number.isSafeInteger(result.expiresAt) || result.expiresAt <= now)
      return problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE)
    await c.env.DB.prepare(
      `
      INSERT INTO identity_verifications (user_id,category,verified_at,expires_at)
      VALUES (?,?,?,?)
      ON CONFLICT(user_id,category) DO UPDATE SET verified_at=excluded.verified_at, expires_at=excluded.expires_at
    `,
    )
      .bind(id, category, now, Math.min(result.expiresAt, now + MAX_VALIDITY_MS))
      .run()
    return sendData(c, { verified: true })
  })
}
