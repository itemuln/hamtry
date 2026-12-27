import { SignJWT, jwtVerify } from 'jose'

const MAX_AGE_SECONDS = 300
const AUDIENCE = 'hamtry-api'

function tokenConfig(env) {
  if (!env.ACCESS_TOKEN_SECRET || env.ACCESS_TOKEN_SECRET.length < 32 || !env.APP_ORIGIN) return null
  return { key: new TextEncoder().encode(env.ACCESS_TOKEN_SECRET), issuer: env.APP_ORIGIN }
}

export async function signAccessToken(env, user, session) {
  const config = tokenConfig(env)
  if (!config) return null
  const now = Math.floor(Date.now() / 1000)
  const expiresIn = Math.min(MAX_AGE_SECONDS, Math.floor(new Date(session.expiresAt).getTime() / 1000) - now)
  if (!Number.isFinite(expiresIn) || expiresIn <= 0) return null
  const accessToken = await new SignJWT({ sid: session.id })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuer(config.issuer)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + expiresIn)
    .sign(config.key)
  return { accessToken, expiresIn, tokenType: 'Bearer' }
}

export async function verifyAccessToken(env, value) {
  const config = tokenConfig(env)
  if (!config || !value || value.length > 2048) return null
  const match = /^Bearer ([A-Za-z0-9_.-]+)$/i.exec(value)
  if (!match) return null
  try {
    const { payload } = await jwtVerify(match[1], config.key, {
      algorithms: ['HS256'],
      typ: 'JWT',
      issuer: config.issuer,
      audience: AUDIENCE,
      maxTokenAge: MAX_AGE_SECONDS,
      requiredClaims: ['sub', 'sid', 'iat', 'exp'],
    })
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') return null
    return { userId: payload.sub, sessionId: payload.sid }
  } catch {
    return null
  }
}
