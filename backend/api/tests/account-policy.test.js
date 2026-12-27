import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApi } from '../src/app.js'
import { testDatabase } from './d1.js'

const origin = 'https://hamtry.example'

test('D1-backed accounts separate property publication, seeker publication and device access', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = { DB, APP_ORIGIN: origin, AUTH_SECRET: 'local-test-secret-'.repeat(3) }
  const api = createApi()
  const call = async (path, { cookie, method = 'GET', body } = {}) => {
    const response = await api.request(
      origin + path,
      {
        method,
        headers: {
          Origin: origin,
          'CF-Connecting-IP': 'fd00::2',
          ...(cookie && { Cookie: cookie }),
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
      },
      env,
    )
    return {
      status: response.status,
      result: response.status === 204 ? null : await response.json(),
      cookie: response.headers
        .getSetCookie()
        .map((item) => item.split(';')[0])
        .join('; '),
    }
  }
  const credentials = { email: 'owner@test.invalid', password: 'local-test-password' }
  const { cookie, result } = await call('/api/auth/sign-up/email', {
    method: 'POST',
    body: { ...credentials, name: 'Owner' },
  })
  assert.ok(cookie)
  const id = result.user.id
  const date = new Date().toISOString()
  const options = { cookie, method: 'POST' }
  const listing = {
    title: 'Room test',
    district: 'Хан-Уул',
    description: 'A valid listing description',
    price: 1200,
    available: '2026-12-30',
  }
  const create = async (kind, location) => {
    const { status, result } = await call('/api/v1/listings', {
      ...options,
      body: { ...listing, kind, location },
    })
    assert.equal(status, 201, JSON.stringify(result))
    return result.data.id
  }
  const property = await create('rooms', [106.91, 47.91])
  const seeker = await create('roommates', null)
  const publish = (id) => call(`/api/v1/listings/${id}/publish`, options)
  assert.equal((await publish(seeker)).status, 200)
  assert.equal((await publish(property)).result.error.code, 'ADVERTISER_REQUIRED')
  assert.equal((await call('/api/v1/me/advertiser', { cookie, method: 'PUT' })).status, 200)
  assert.equal((await publish(property)).result.error.code, 'VERIFICATION_INCOMPLETE')
  await DB.prepare("INSERT INTO verification_checks VALUES ('legacy',?,'legacy-result','passed',?,?)")
    .bind(id, Date.now(), Date.now())
    .run()
  assert.equal((await publish(property)).result.error.code, 'VERIFICATION_INCOMPLETE')
  const room = (
    await call(`/api/v1/listings/${property}/rooms`, {
      ...options,
      body: { position: 0, name: 'Room' },
    })
  ).result.data.id
  for (const variant of ['detail', 'card', 'map']) {
    await DB.prepare(
      `
      INSERT INTO photos (id,listing_id,room_id,owner_id,object_key,variant,mime,bytes,width,height,position,created_at)
      VALUES (?,?,?,?,?,?,'image/png',1,1,1,0,?)
    `,
    )
      .bind(variant, property, room, id, variant, variant, Date.now())
      .run()
  }
  const grant = (category) =>
    DB.prepare('INSERT INTO identity_verifications VALUES (?,?,?,?)')
      .bind(id, category, Date.now(), Date.now() + 60000)
      .run()
  // 5 шалгуураас 2 (40%) хангагдсан үед нийтэлж болохгүй, 3 (60%) болоход болно.
  await grant('liveness')
  await grant('dan')
  assert.equal((await publish(property)).result.error.code, 'VERIFICATION_INCOMPLETE')
  await DB.prepare('UPDATE user SET emailVerified=1 WHERE id=?').bind(id).run()
  assert.equal((await publish(property)).status, 200)
  assert.equal((await call(`/api/v1/listings/${property}`)).status, 200)
  const otherDevice = await call('/api/auth/sign-in/email', { method: 'POST', body: credentials })
  assert.ok(otherDevice.cookie)
  const sessions = (await call('/api/v1/me/sessions', { cookie })).result.data
  assert.equal(sessions.length, 2)
  assert.ok(sessions.every((item) => !('token' in item) && !('ipAddress' in item)))
  const otherId = sessions.find((item) => !item.current).id
  assert.equal((await call(`/api/v1/me/sessions/${otherId}`, { method: 'DELETE', cookie })).status, 204)
  assert.equal((await call('/api/v1/me', { cookie: otherDevice.cookie })).status, 401)
  await DB.prepare('UPDATE user SET suspended_at=? WHERE id=?').bind(Date.parse(date), id).run()
  assert.equal((await call('/api/v1/me', { cookie })).status, 403)
  assert.equal((await call(`/api/v1/listings/${property}`, { cookie })).status, 200)
})

test('a short-lived token checks its issuer, signature and live D1 session', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const { signAccessToken, verifyAccessToken } = await import('../src/auth/access-token.js')
  const env = { DB, APP_ORIGIN: origin, ACCESS_TOKEN_SECRET: 'test-only-access-token-key-'.repeat(2) }
  const api = createApi()
  const now = new Date().toISOString(),
    expiresAt = new Date(Date.now() + 900000).toISOString()
  await DB.prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)')
    .bind('owner', 'Owner', 'owner@test.invalid', now, now)
    .run()
  await DB.prepare('INSERT INTO session (id,token,userId,createdAt,updatedAt,expiresAt) VALUES (?,?,?,?,?,?)')
    .bind('session', 'opaque', 'owner', now, now, expiresAt)
    .run()
  const { accessToken, expiresIn } = await signAccessToken(env, { id: 'owner' }, { id: 'session', expiresAt })
  assert.equal(expiresIn, 300)
  const authorization = `Bearer ${accessToken}`
  assert.equal(await verifyAccessToken({ ...env, APP_ORIGIN: 'https://other.example' }, authorization), null)
  assert.equal(await verifyAccessToken(env, authorization + 'invalid'), null)
  const call = () => api.request(origin + '/api/v1/me', { headers: { Authorization: authorization } }, env)
  assert.equal((await call()).status, 200)
  assert.equal(
    (
      await api.request(
        origin + '/api/v1/me/access-token',
        {
          method: 'POST',
          headers: { Authorization: authorization, Origin: origin },
        },
        env,
      )
    ).status,
    403,
  )
  await DB.prepare("DELETE FROM session WHERE id='session'").run()
  assert.equal((await call()).status, 401)
})

test('hosted verification cannot use a foreign URL or approve a different account', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const { signAccessToken } = await import('../src/auth/access-token.js')
  let providerResult
  const env = {
    DB,
    APP_ORIGIN: origin,
    ACCESS_TOKEN_SECRET: 'test-only-access-token-key-'.repeat(2),
    LIVENESS_PROVIDER_ORIGIN: 'https://verification.example',
    LIVENESS_PROVIDER: { fetch: async () => Response.json(providerResult) },
  }
  const api = createApi()
  const now = new Date().toISOString(),
    expiresAt = new Date(Date.now() + 900000).toISOString()
  await DB.prepare('INSERT INTO user (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)')
    .bind('owner', 'Owner', 'owner@test.invalid', now, now)
    .run()
  await DB.prepare('INSERT INTO session (id,token,userId,createdAt,updatedAt,expiresAt) VALUES (?,?,?,?,?,?)')
    .bind('session', 'opaque', 'owner', now, now, expiresAt)
    .run()
  const { accessToken } = await signAccessToken(env, { id: 'owner' }, { id: 'session', expiresAt })
  const readStatus = async () =>
    (
      await api.request(
        origin + '/api/v1/me/verification',
        { headers: { Authorization: `Bearer ${accessToken}`, Origin: origin } },
        env,
      )
    ).json()
  await DB.prepare(
    `INSERT INTO verification_checks (id,user_id,upstream_id,status,created_at)
     VALUES ('face','owner','face-session','failed',?)`,
  )
    .bind(Date.now())
    .run()
  assert.equal((await readStatus()).data.faceCheckPassed, false)
  await DB.prepare("UPDATE verification_checks SET status='passed' WHERE id='face'").run()
  const cameraStatus = (await readStatus()).data
  assert.equal(cameraStatus.faceCheckPassed, true)
  assert.equal(cameraStatus.liveness, false)

  const call = (action) =>
    api.request(
      origin + '/api/v1/me/verification/liveness/' + action,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, Origin: origin },
      },
      env,
    )
  providerResult = { url: 'https://other.example/session' }
  assert.equal((await call('start')).status, 503)
  providerResult = { url: 'https://verification.example/session' }
  assert.equal((await call('start')).status, 200)
  providerResult = { accountId: 'other', status: 'verified', expiresAt: Date.now() + 60000 }
  assert.equal((await call('refresh')).status, 503)
  assert.equal(await DB.prepare('SELECT user_id FROM identity_verifications').first(), null)
  providerResult.accountId = 'owner'
  assert.equal((await call('refresh')).status, 200)
  assert.equal((await DB.prepare('SELECT user_id FROM identity_verifications').first()).user_id, 'owner')
  providerResult.status = 'revoked'
  assert.equal((await call('refresh')).status, 200)
  assert.equal(await DB.prepare('SELECT user_id FROM identity_verifications').first(), null)

  const startDan = () =>
    api.request(
      origin + '/api/v1/me/verification/dan/start',
      { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, Origin: origin } },
      env,
    )
  assert.equal((await startDan()).status, 503)
  env.DEMO_DAN = 'true'
  assert.equal((await readStatus()).data.dan, false)
  assert.deepEqual((await (await startDan()).json()).data, { verified: true, demo: true })
  const demoStatus = (await readStatus()).data
  assert.equal(demoStatus.dan, true)
  assert.equal(demoStatus.danDemo, true)
})
