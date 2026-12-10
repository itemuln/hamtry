import { ApiError, ERROR } from './utils/errors.js'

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

// Зөв кодыг нэг SQL үйлдлээр зарцуулж, зэрэгцээ хүсэлтээр давтан нэвтрэхээс сэргийлнэ.
export async function consumePhoneOTP(env, { phoneNumber, code }) {
  if (!/^[1-9][0-9]{7}$/.test(phoneNumber) || !/^[0-9]{6}$/.test(code)) return false
  const now = Date.now(),
    hash = await codeHash(env, phoneNumber, code)
  const attempt = await env.DB.prepare(
    'UPDATE phone_login_codes SET attempts=attempts+1 WHERE phone=? AND expires_at>? AND attempts<5',
  )
    .bind(phoneNumber, now)
    .run()
  if (!attempt.meta.changes) return false
  return Boolean(
    await env.DB.prepare(
      'DELETE FROM phone_login_codes WHERE phone=? AND code_hash=? AND expires_at>? AND attempts<=5 RETURNING phone',
    )
      .bind(phoneNumber, hash, now)
      .first(),
  )
}

// Түлхүүр болон кодыг зөвхөн сервер ашиглана. Provider-ийн алдааг логт задлахгүй.
export async function sendPhoneOTP(env, { phoneNumber, code }, send = fetch) {
  if (!/^[1-9][0-9]{7}$/.test(phoneNumber) || !/^[0-9]{6}$/.test(code))
    throw new ApiError(422, ERROR.INVALID_FIELD)
  if (!env.VERIFY_MN_API_KEY) throw new ApiError(503, ERROR.VERIFICATION_UNAVAILABLE)
  const now = Date.now(),
    hash = await codeHash(env, phoneNumber, code)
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
    const response = await send('https://api.verify.mn/notify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.VERIFY_MN_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({ phone: phoneNumber, type: 'otp.login', data: { code, minutes: 5 } }),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    })
    try {
      if (response.status !== 202) {
        const failure = await response.json().catch(() => null)
        const providerCode =
          typeof failure?.code === 'string' && /^[A-Z_]{1,60}$/.test(failure.code) ? failure.code : undefined
        console.error(
          JSON.stringify({ event: 'phone_otp_delivery_failed', status: response.status, providerCode }),
        )
        throw new ApiError(503, ERROR.VERIFICATION_UNAVAILABLE)
      }
      const result = await response.json()
      if (result.status !== 'QUEUED' || typeof result.requestId !== 'string')
        throw new ApiError(503, ERROR.VERIFICATION_UNAVAILABLE)
    } finally {
      if (!response.bodyUsed) await response.body?.cancel()
    }
  } catch (error) {
    await env.DB.prepare('DELETE FROM phone_login_codes WHERE phone=? AND code_hash=?')
      .bind(phoneNumber, hash)
      .run()
    throw error
  }
}
