import { userId } from '../utils/common.js'
import { ApiError, ERROR, problem } from '../utils/errors.js'

export async function requireActiveAccount(db, id) {
  let account
  try {
    account = await db.prepare('SELECT suspended_at FROM user WHERE id=?').bind(id).first()
  } catch {
    throw new ApiError(503, ERROR.DATABASE_UNAVAILABLE)
  }
  if (!account) throw new ApiError(401, ERROR.UNAUTHORIZED)
  if (account.suspended_at !== null) throw new ApiError(403, ERROR.FORBIDDEN)
}

// Shared by the preflight check and the atomic property publication update.
export const activeVerification = (category, id = '?', now = '?') =>
  `EXISTS (SELECT 1 FROM identity_verifications WHERE user_id=${id} AND category='${category}' AND expires_at>${now})`

// Зар нийтлэх, гэрээ бөглөхөд 5 шалгуураас хамгийн багадаа 3 нь (60%) хангагдсан байна.
export const VERIFICATION_MIN = 3

// Хангасан шалгуурын тоо: утас, и-мэйл, passkey, нүүр, ДАН. `user` нь user хүснэгтийн alias.
export const verifiedChecks = (user = 'u', now = '?') =>
  `(COALESCE(${user}.phoneNumberVerified,0)+COALESCE(${user}.emailVerified,0)+
  EXISTS(SELECT 1 FROM passkey k WHERE k.userId=${user}.id)+
  ${activeVerification('liveness', `${user}.id`, now)}+
  ${activeVerification('dan', `${user}.id`, now)})`

export async function verificationStatus(db, id, now = Date.now()) {
  try {
    return await db
      .prepare(
        `
      SELECT EXISTS (SELECT 1 FROM advertiser_profiles WHERE user_id=?) AS advertiser,
             ${activeVerification('liveness')} AS liveness,
             ${activeVerification('dan')} AS dan,
             (SELECT ${verifiedChecks('u')} FROM user u WHERE u.id=?) AS checks
    `,
      )
      .bind(id, id, now, id, now, now, now, id)
      .first()
  } catch {
    throw new ApiError(503, ERROR.DATABASE_UNAVAILABLE)
  }
}

// property: зар нийтлэх, level: чат эхлүүлэх. Хоёулаа тусдаа нүүр/ДАН биш, нийт түвшин (60%) шалгана.
export async function requireVerification(db, id, { property = false, level = false } = {}) {
  const status = await verificationStatus(db, id)
  if (property || level) {
    if (property && !status.advertiser) throw new ApiError(403, ERROR.ADVERTISER_REQUIRED)
    if (status.checks < VERIFICATION_MIN) throw new ApiError(403, ERROR.VERIFICATION_INCOMPLETE)
    return
  }
  if (!status.liveness) throw new ApiError(403, ERROR.LIVENESS_REQUIRED)
}

export function rateLimit(operation, max, seconds) {
  return async (c, next) => {
    const now = Math.floor(Date.now() / 1000)
    const window = Math.floor(now / seconds)
    let result
    try {
      result = await c.env.DB.prepare(
        `
        INSERT INTO operation_limits (user_id, operation, window, attempts) VALUES (?, ?, ?, 1)
        ON CONFLICT(user_id, operation) DO UPDATE SET window=excluded.window,
          attempts=CASE WHEN operation_limits.window<>excluded.window THEN 1 ELSE attempts+1 END
        WHERE operation_limits.window<>excluded.window OR attempts<?
      `,
      )
        .bind(userId(c), operation, window, max)
        .run()
    } catch {
      return problem(c, 503, ERROR.DATABASE_UNAVAILABLE)
    }
    if (result.meta.changes) return next()
    c.header('Retry-After', String(seconds - (now % seconds)))
    return problem(c, 429, ERROR.RATE_LIMITED)
  }
}
