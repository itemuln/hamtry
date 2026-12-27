import { ERROR } from '../../utils/errors.js'
import { verificationStatus } from '../../auth/account-policy.js'
import { findPassedFaceCheck, recordVerification, revokeVerification } from './repository.js'

const MAX_VALIDITY_MS = 90 * 86400000

function provider(env, category) {
  if (category === 'liveness') return [env.LIVENESS_PROVIDER, env.LIVENESS_PROVIDER_ORIGIN]
  if (category === 'dan') return [env.DAN_PROVIDER, env.DAN_PROVIDER_ORIGIN]
  return []
}

// DEMO_DAN=true: ДАН үйлчилгээ холбогдоогүй үед товч дарахад шууд баталгаажна. Жинхэнэ ДАН шалгалт биш.
const danDemo = (env) => env.DEMO_DAN === 'true' && !provider(env, 'dan').every(Boolean)

export async function getVerification(env, id, emailVerified) {
  const db = env.DB
  const [status, faceCheck] = await Promise.all([verificationStatus(db, id), findPassedFaceCheck(db, id)])
  return {
    email: Boolean(emailVerified),
    liveness: Boolean(status.liveness),
    faceCheckPassed: Boolean(faceCheck),
    dan: Boolean(status.dan),
    livenessAvailable: Boolean(provider(env, 'liveness').every(Boolean)),
    danAvailable: Boolean(provider(env, 'dan').every(Boolean)) || danDemo(env),
    danDemo: danDemo(env),
  }
}

export async function requestVerification(env, id, category, action) {
  const [binding, origin] = provider(env, category)
  if (!['liveness', 'dan'].includes(category) || !['start', 'refresh'].includes(action))
    return { status: 404, error: ERROR.NOT_FOUND }
  if (category === 'dan' && danDemo(env)) {
    if (action === 'refresh') return { data: { verified: false } }
    const now = Date.now()
    await recordVerification(env.DB, id, 'dan', now, now + MAX_VALIDITY_MS)
    return { data: { verified: true, demo: true } }
  }
  if (!binding || !origin) return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }

  let result
  try {
    const response = await binding.fetch(`https://verification.internal/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId: id }),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
    result = await response.json()
  } catch {
    return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
  }

  if (action === 'start') {
    let url
    try {
      url = new URL(result?.url)
    } catch {
      return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
    }
    if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password)
      return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
    return { data: { url: url.href } }
  }

  if (result?.accountId !== id) return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
  if (result.status === 'revoked') {
    await revokeVerification(env.DB, id, category)
    return { data: { verified: false } }
  }
  if (result.status === 'pending' || result.status === 'failed') return { data: { verified: false } }
  const now = Date.now()
  if (result.status !== 'verified' || !Number.isSafeInteger(result.expiresAt) || result.expiresAt <= now)
    return { status: 503, error: ERROR.VERIFICATION_UNAVAILABLE }
  await recordVerification(env.DB, id, category, now, Math.min(result.expiresAt, now + MAX_VALIDITY_MS))
  return { data: { verified: true } }
}
