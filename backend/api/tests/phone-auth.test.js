import assert from 'node:assert/strict'
import { test } from 'node:test'
import { testDatabase } from './d1.js'
import { consumePhoneOTP, sendPhoneOTP } from '../src/integrations/verify-mn.js'
import { api } from '../src/app.js'

const settings = (DB) => ({
  DB,
  AUTH_SECRET: 'test-secret-for-phone-'.repeat(3),
  VERIFY_MN_API_KEY: 'test-provider-key',
})
const payload = { phoneNumber: '99112233', code: '042913' }
const accepted = async (url, options) => {
  if (!options.body) return Response.json({ sessionId: 'test', sessionStatus: 'VERIFIED' })
  const body = JSON.parse(options.body)
  if (url === 'https://api.verify.mn/sessions')
    return Response.json(
      {
        sessionId: 'test',
        phone: body.phone,
        text: body.text,
        shortcode: '144773',
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      },
      { status: 201 },
    )
  throw Error('unexpected url')
}
test('phone sessions require provider confirmation, expire and cannot be reused', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = settings(DB)
  const proof = { ...payload, ...(await sendPhoneOTP(env, payload, accepted)) }
  await assert.rejects(sendPhoneOTP(env, payload, accepted), (e) => e.status === 429)
  for (const [sessionId, sessionStatus] of [
    ['test', 'PENDING'],
    ['other', 'VERIFIED'],
  ])
    assert.equal(
      await consumePhoneOTP(env, proof, async () => Response.json({ sessionId, sessionStatus })),
      false,
    )
  const results = await Promise.all([
    consumePhoneOTP(env, proof, accepted),
    consumePhoneOTP(env, proof, accepted),
  ])
  assert.equal(results.filter(Boolean).length, 1)
  const expired = { ...payload, ...(await sendPhoneOTP(env, payload, accepted)) }
  await DB.prepare('UPDATE phone_login_codes SET expires_at=0').run()
  assert.equal(await consumePhoneOTP(env, expired, accepted), false)
})

test('provider clock skew does not shorten the phone code lifetime', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const behind = async (url, options) => {
    const response = await accepted(url, options)
    if (!options.body) return response
    // Verify.mn-ийн цаг серверийнхээс 287 секунд хоцорсон тохиолдол.
    const body = await response.json()
    return Response.json({ ...body, expiresAt: new Date(Date.now() + 13000).toISOString() }, { status: 201 })
  }
  const { expiresAt } = await sendPhoneOTP(settings(DB), payload, behind)
  assert.ok(expiresAt - Date.now() > 290000)
})

test('provider failure invalidates the pending phone code', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = settings(DB)
  await assert.rejects(sendPhoneOTP(env, payload, async () => new Response(null, { status: 402 })))
  assert.equal(await consumePhoneOTP(env, payload), false)
})

test('phone OTP creates a real cookie session and preserves the same account on repeat login', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = { ...settings(DB), APP_ORIGIN: 'https://hamtry.test' }
  let code
  t.mock.method(globalThis, 'fetch', accepted)
  const call = (path, body) =>
    api.fetch(
      new Request(`${env.APP_ORIGIN}/api/auth/phone-number/${path}`, {
        method: 'POST',
        headers: { Origin: env.APP_ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    )
  code = (await (await call('send-otp', { phoneNumber: payload.phoneNumber })).json()).challenge.code
  assert.equal((await call('verify', { phoneNumber: payload.phoneNumber, code: '000000' })).status, 400)
  const response = await call('verify', { phoneNumber: payload.phoneNumber, code })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  const { user } = await response.json()
  assert.equal(user.phoneNumberVerified, true)
  assert.equal((await call('verify', { phoneNumber: payload.phoneNumber, code })).status, 400)
  await DB.prepare('DELETE FROM phone_login_codes').run()
  code = (await (await call('send-otp', { phoneNumber: payload.phoneNumber })).json()).challenge.code
  assert.equal(
    (await (await call('verify', { phoneNumber: payload.phoneNumber, code })).json()).user.id,
    user.id,
  )
})

test('provider rejection returns a stable unavailable error instead of an internal auth crash', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = { ...settings(DB), APP_ORIGIN: 'https://hamtry.test' }
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'SCOPE_NOT_ALLOWED' }, { status: 403 }),
  )
  const response = await api.fetch(
    new Request(env.APP_ORIGIN + '/api/auth/phone-number/send-otp', {
      method: 'POST',
      headers: {
        Origin: env.APP_ORIGIN,
        'Content-Type': 'application/json',
        'CF-Connecting-IP': 'fd00::1234',
      },
      body: JSON.stringify({ phoneNumber: payload.phoneNumber }),
    }),
    env,
  )
  assert.equal(response.status, 503)
  assert.equal((await response.json()).error.code, 'VERIFICATION_UNAVAILABLE')
})
