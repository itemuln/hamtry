import { ApiError, ERROR } from '../utils/errors.js'

async function codeHash(env, phone, code) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.AUTH_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${phone}:${code}`))
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const sessions = 'https://api.verify.mn/sessions'
const unavailable = () => new ApiError(503, ERROR.VERIFICATION_UNAVAILABLE)

// Хөтчийн хариунд найдалгүй Verify.mn-ээс төлөвийг шалгаад хүсэлтийг нэг удаа зарцуулна.
export async function consumePhoneOTP(env, { phoneNumber, code }, send = fetch) {
  if (!/^[1-9][0-9]{7}$/.test(phoneNumber) || !/^[a-zA-Z0-9_-]{1,128}[.][a-f0-9-]{36}$/.test(code))
    return false
  const hash = await codeHash(env, phoneNumber, code)
  const where = ' WHERE phone=? AND code_hash=? AND expires_at>?'
  const query = (sql) =>
    env.DB.prepare(sql + where)
      .bind(phoneNumber, hash, Date.now())
      .first()
  if (!(await query('SELECT phone FROM phone_login_codes'))) return false
  const [id] = code.split('.')
  const response = await send(sessions + '/' + id, { redirect: 'manual', signal: AbortSignal.timeout(8000) })
  if (!response.ok) return false
  const result = await response.json()
  if (result.sessionId !== id || result.sessionStatus !== 'VERIFIED') return false
  return Boolean(
    await env.DB.prepare('DELETE FROM phone_login_codes' + where + ' RETURNING phone')
      .bind(phoneNumber, hash, Date.now())
      .first(),
  )
}

export async function sendPhoneOTP(env, { phoneNumber }, send = fetch) {
  if (!/^[1-9][0-9]{7}$/.test(phoneNumber)) throw new ApiError(422, ERROR.INVALID_FIELD)
  if (!env.VERIFY_MN_API_KEY) throw unavailable()
  const now = Date.now(),
    hash = await codeHash(env, phoneNumber, crypto.randomUUID())
  const saved = await env.DB.prepare(
    `
    INSERT INTO phone_login_codes(phone,code_hash,expires_at,sent_at,attempts) VALUES (?,?,?,?,0)
    ON CONFLICT(phone) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at,
      sent_at=excluded.sent_at,attempts=0 WHERE phone_login_codes.sent_at<=?
  `,
  )
    .bind(phoneNumber, hash, now + 300000, now, now - 60000)
    .run()
  if (!saved.meta.changes) throw new ApiError(429, ERROR.AUTH_RATE_LIMIT)

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const text = crypto.randomUUID().slice(0, 8).toUpperCase()
      const response = await send(sessions, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.VERIFY_MN_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneNumber, text }),
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      })
      if (response.status !== 201) {
        await response.body?.cancel()
        if (response.status === 409) continue
        console.error(JSON.stringify({ event: 'phone_session_failed', status: response.status }))
        throw unavailable()
      }
      const result = await response.json()
      const { sessionId, shortcode } = result
      // Verify.mn-ийн цагийг серверийн цагтай хольвол цаг зөрөхөд хугацаа богиносно; өөрийн цагаар 5 минут тоолно.
      const expiresAt = now + 300000
      if (
        typeof sessionId !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(sessionId) ||
        result.phone !== phoneNumber ||
        result.text !== text ||
        shortcode !== '144773' ||
        !Number.isFinite(Date.parse(result.expiresAt))
      )
        throw unavailable()
      const code = sessionId + '.' + crypto.randomUUID()
      const updated = await env.DB.prepare(
        'UPDATE phone_login_codes SET code_hash=?,expires_at=? WHERE phone=? AND code_hash=?',
      )
        .bind(await codeHash(env, phoneNumber, code), expiresAt, phoneNumber, hash)
        .run()
      if (!updated.meta.changes) throw unavailable()
      return { sessionId, shortcode, text, expiresAt, code }
    }
    throw unavailable()
  } catch (error) {
    await env.DB.prepare('DELETE FROM phone_login_codes WHERE phone=? AND code_hash=?')
      .bind(phoneNumber, hash)
      .run()
    throw error
  }
}
