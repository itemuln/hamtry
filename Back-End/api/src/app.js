import { signAccessToken, verifyAccessToken } from './access-token.js'
import { chatController } from './features/chat/controller.js'
import {
  d1ListingsRepository,
  listingRoutes,
  listingsService,
  registerListingWrites,
} from './features/listings/index.js'
import { logRequestError, notFound } from './utils/common.js'
import { MAX_JSON_BYTES, MAX_UPLOAD_BYTES, MAX_VERIFICATION_BYTES } from './utils/constants.js'
import { openapi } from './transports/openapi.js'
import { registerGraphql } from './transports/graphql.js'
import { registerModeration } from './features/moderation.js'
import { registerSaved } from './features/saved.js'
import { registerProfiles } from './features/profiles.js'
import { ERROR, ApiError, problem } from './utils/errors.js'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { requestId } from 'hono/request-id'
import { authFeatures, createAuth, trustedOrigins } from './auth.js'
import { resendReady } from './resend.js'
import { registerMedia } from './features/media.js'
import { requireActiveAccount } from './features/account-policy.js'
import { registerActivity } from './features/activity.js'
import { registerSessions } from './features/sessions.js'
import { registerIdentityVerification } from './features/identity-verification.js'
import { MAX_DOCX_SIZE, registerContractDocuments } from './features/contract-documents.js'
import { registerLiveness } from './features/liveness.js'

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

export function createApi({ catalog = d1ListingsRepository, legacySelfieSandbox = false } = {}) {
  const api = new Hono()
  api.use('*', requestId())
  api.use('*', async (c, next) => {
    const start = performance.now()
    await next()
    const duration = performance.now() - start
    c.header('Server-Timing', `api;dur=${duration.toFixed(2)}`)
  })
  api.get('/api/openapi.json', (c) => c.json(openapi))
  api.get('/api/docs', (c) =>
    c.html(`<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Hamtry API</title>
<h1>Hamtry API</h1><p><a href="/api/openapi.json">Download the OpenAPI specification</a></p>
<table><thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead><tbody>
${Object.entries(openapi.paths)
  .flatMap(([path, operations]) =>
    Object.entries(operations).map(
      ([method, operation]) =>
        `<tr><td>${method.toUpperCase()}</td><td><code>${path}</code></td><td>${operation.summary}</td></tr>`,
    ),
  )
  .join('')}
</tbody></table></html>`),
  )
  api.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Referrer-Policy', 'no-referrer')
    if (!c.env.DB && c.req.path !== '/api/liveness/health') return problem(c, 503, ERROR.DATABASE_UNAVAILABLE)
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      const allowed = trustedOrigins(c.env, new URL(c.req.url).origin)
      if (!allowed.includes(c.req.header('Origin'))) return problem(c, 403, ERROR.INVALID_ORIGIN)
    }
    await next()
  })
  api.use('*', (c, next) =>
    bodyLimit({
      maxSize: /^\/api\/v1\/chats\/[^/]+\/attachments$/.test(c.req.path)
        ? 8 * 1024 * 1024 + 16384
        : c.req.path === '/api/v1/me/avatar'
          ? 160 * 1024
          : /^\/api\/v1\/listings\/[^/]+\/photos$/.test(c.req.path)
            ? MAX_UPLOAD_BYTES
            : c.req.path === '/api/liveness/verify'
              ? MAX_VERIFICATION_BYTES
              : /^\/api\/v1\/me\/documents\/[^/]+$/.test(c.req.path)
                ? MAX_DOCX_SIZE + 4096
                : /^\/api\/v1\/chats\/[^/]+\/agreements\/[^/]+$/.test(c.req.path)
                  ? 128 * 1024
                  : MAX_JSON_BYTES,
      onError: (c) => problem(c, 413, ERROR.BODY_TOO_LARGE),
    })(c, next),
  )
  api.get('/api/v1/health', async (c) => {
    await c.env.DB.prepare('SELECT 1').first()
    return c.json({
      status: 'ready',
      service: 'hamtry-api',
      auth: Boolean(c.env.AUTH_SECRET?.length >= 32),
      media: Boolean(c.env.PHOTOS),
      authFeatures: authFeatures(c.env, new URL(c.req.url).origin),
    })
  })
  if (legacySelfieSandbox)
    api.post('/api/dev/verify', async (c) => {
      const body = await c.req.json()
      if (
        typeof body.phone !== 'string' ||
        !body.phone.trim() ||
        body.phone.length > 80 ||
        !/^\d{6}$/.test(body.code || '')
      )
        return problem(c, 422, ERROR.INVALID_FIELD)
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(c.env.AUTH_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      )
      const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body.phone))
      const password = Array.from(new Uint8Array(signature), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('')
      const identity = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.phone.trim()))
      const email =
        Array.from(new Uint8Array(identity), (byte) => byte.toString(16).padStart(2, '0')).join('') +
        '@phone.hamtry.invalid'
      const auth = authFor(c)
      const headers = c.req.raw.headers
      let response = await auth.api.signInEmail({ body: { email, password }, headers, asResponse: true })
      if (!response.ok)
        response = await auth.api.signUpEmail({
          body: { email, password, name: 'Хэрэглэгч' },
          headers,
          asResponse: true,
        })
      return response
    })
  // Бусад OTP нэвтрэх замыг нийтэд нээхгүй.
  for (const action of ['request-email-change', 'change-email']) {
    api.post(`/api/auth/email-otp/${action}`, async (c, next) => {
      if (!authFeatures(c.env, new URL(c.req.url).origin).linkEmail) return notFound(c)
      c.set('linkEmail', true)
      return requireUser(c, async () => {
        const user = c.get('user')
        if (
          c.get('accessToken') ||
          !user.phoneNumberVerified ||
          !user.email.endsWith('@phone.hamtry.invalid')
        )
          return problem(c, 403, ERROR.FORBIDDEN)
        return next()
      })
    })
  }
  api.use('/api/auth/passkey/*', async (c, next) => {
    const origin = new URL(c.req.url).origin
    if (!authFeatures(c.env, origin).passkey) return notFound(c)
    const action = c.req.path.split('/').pop()
    if (['generate-authenticate-options', 'verify-authentication'].includes(action)) return next()
    if (
      !['generate-register-options', 'verify-registration', 'list-user-passkeys', 'delete-passkey'].includes(
        action,
      )
    )
      return notFound(c)
    return requireUser(c, () => (c.get('accessToken') ? problem(c, 403, ERROR.FORBIDDEN) : next()))
  })
  api.all('/api/auth/*', async (c) => {
    if (
      c.req.path.startsWith('/api/auth/phone-number/') &&
      !['send-otp', 'verify'].includes(c.req.path.split('/').pop())
    )
      return notFound(c)
    const response = await authFor(c).handler(c.req.raw)
    if (response.ok && c.get('phoneChallenge'))
      return c.json({ challenge: c.get('phoneChallenge') }, 200, { 'Cache-Control': 'no-store' })
    if (response.ok && c.get('emailDemoCode'))
      return c.json({ demoCode: c.get('emailDemoCode') }, 200, { 'Cache-Control': 'no-store' })
    if (response.ok || response.status < 400) return response
    const code =
      response.status === 429
        ? ERROR.AUTH_RATE_LIMIT
        : (c.get('linkEmail') || c.req.path.startsWith('/api/auth/phone-number/')) && response.status === 503
          ? ERROR.VERIFICATION_UNAVAILABLE
          : response.status >= 500
            ? ERROR.INTERNAL_ERROR
            : ERROR.AUTH_FAILED
    const retryAfter = response.headers.get('Retry-After') ?? response.headers.get('X-Retry-After')
    if (retryAfter) c.header('Retry-After', retryAfter)
    await response.body?.cancel()
    return problem(c, response.status, code)
  })
  api.use('*', (c, next) => {
    if (c.env.DB) c.set('catalog', listingsService(catalog(c.env.DB)))
    return next()
  })
  registerGraphql(api)
  const v1 = new Hono()
  v1.post('/me/access-token', requireUser, async (c) => {
    if (c.get('accessToken')) return problem(c, 403, ERROR.FORBIDDEN)
    const data = await signAccessToken(c.env, c.get('user'), c.get('session'))
    if (!data) return problem(c, 503, ERROR.AUTH_NOT_CONFIGURED)
    return c.json({ data })
  })
  v1.route('/chats', chatController(requireUser))
  v1.route('/listings', listingRoutes)
  registerListingWrites(v1, requireUser)
  registerMedia(v1, requireUser, authFor)
  registerProfiles(v1, requireUser)
  registerSessions(v1, requireUser)
  registerContractDocuments(v1, requireUser)
  registerActivity(v1, requireUser)
  registerIdentityVerification(v1, requireUser)
  registerSaved(v1, requireUser)
  registerModeration(v1, requireUser)
  // A configured HTTPS inference origin enables camera checks independently of local auth shortcuts.
  api.use('/api/liveness/*', (c, next) =>
    legacySelfieSandbox || c.env.LIVENESS_ORIGIN?.startsWith('https://')
      ? next()
      : problem(c, 503, ERROR.VERIFICATION_UNAVAILABLE),
  )
  registerLiveness(api, requireUser)
  api.route('/api/v1', v1)
  api.notFound(notFound)
  api.onError((error, c) => {
    if (error instanceof ApiError) return problem(c, error.status, error.code, error.details)
    if (
      /^\/api\/v1\/me\/documents(?:\/[^/]+)?$/.test(c.req.path) &&
      [error.message, error.cause?.message].some((message) =>
        /no such table: contract_documents\b/i.test(message),
      )
    )
      return problem(c, 503, ERROR.CONTRACT_STORAGE_PENDING)
    logRequestError(c, error)
    return problem(c, 500, ERROR.INTERNAL_ERROR, { requestId: c.get('requestId') })
  })
  return api
}

export const api = createApi()
