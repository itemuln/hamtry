import { verifyAccessToken } from './access-token.js'
import { requireActiveAccount } from './account-policy.js'
import { createAuth } from './config.js'
import { resendReady } from '../integrations/resend.js'
import { ERROR, problem } from '../utils/errors.js'

export const authFor = (c) =>
  c.get('auth') ||
  (() => {
    const execution =
      !c.get('linkEmail') &&
      !c.req.path.startsWith('/api/auth/phone-number/') &&
      (c.env.AUTH_MAILER || c.env.AUTH_EMAIL || resendReady(c.env))
        ? c.executionCtx
        : undefined
    const auth = createAuth(
      c.env,
      new URL(c.req.url).origin,
      execution,
      c.get('linkEmail'),
      (challenge) => c.set('phoneChallenge', challenge),
      (code) => c.set('emailDemoCode', code),
    )
    c.set('auth', auth)
    return auth
  })()
export const requireUser = async (c, next) => {
  const authorization = c.req.header('Authorization')
  if (authorization) {
    const token = await verifyAccessToken(c.env, authorization)
    if (!token) return problem(c, 401, ERROR.UNAUTHORIZED)
    let user
    try {
      user = await c.env.DB.prepare(
        `
        SELECT u.id,u.name,u.email,u.emailVerified,u.role,u.suspended_at
        FROM session s JOIN user u ON u.id=s.userId
        WHERE s.id=? AND s.userId=? AND julianday(s.expiresAt)>julianday('now')
      `,
      )
        .bind(token.sessionId, token.userId)
        .first()
    } catch {
      return problem(c, 503, ERROR.DATABASE_UNAVAILABLE)
    }
    if (!user) return problem(c, 401, ERROR.UNAUTHORIZED)
    if (user.suspended_at !== null) return problem(c, 403, ERROR.FORBIDDEN)
    c.set('user', user)
    c.set('session', { id: token.sessionId })
    c.set('accessToken', true)
    return next()
  }
  const auth = authFor(c)
  let session
  try {
    session = await auth.api.getSession({ headers: c.req.raw.headers, query: { disableRefresh: true } })
  } catch {
    return problem(c, 503, ERROR.DATABASE_UNAVAILABLE)
  }
  if (!session) return problem(c, 401, ERROR.UNAUTHORIZED)
  await requireActiveAccount(c.env.DB, session.user.id)
  c.set('user', session.user)
  c.set('session', session.session)
  return next()
}
