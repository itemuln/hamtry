import assert from 'node:assert/strict'
import { test } from 'node:test'
import { testDatabase } from './d1.js'
import { consumePhoneOTP, sendPhoneOTP } from '../src/verify-mn.js'
import { api } from '../src/app.js'

const settings = (DB) => ({
  DB,
  AUTH_SECRET: 'test-secret-for-phone-'.repeat(3),
  VERIFY_MN_API_KEY: 'test-provider-key',
})
const payload = { phoneNumber: '99112233', code: '042913' }
const accepted = async (url, options) => {
  assert.equal(url, 'https://api.verify.mn/notify')
  assert.equal(options.redirect, 'manual')
  assert.equal(JSON.parse(options.body).type, 'otp.login')
  assert.ok(options.headers['Idempotency-Key'])
  return Response.json({ status: 'QUEUED', requestId: 'test-request' }, { status: 202 })
}

test('phone codes expire, lock after five mistakes, and cannot be redeemed twice', async (t) => {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = settings(DB)
  await sendPhoneOTP(env, payload, accepted)
  await assert.rejects(sendPhoneOTP(env, payload, accepted), (error) => error.status === 429)
  for (let i = 0; i < 5; i++) assert.equal(await consumePhoneOTP(env, { ...payload, code: '111111' }), false)
  assert.equal(await consumePhoneOTP(env, payload), false)
  await DB.prepare('DELETE FROM phone_login_codes').run()
  await sendPhoneOTP(env, payload, accepted)
  const results = await Promise.all([consumePhoneOTP(env, payload), consumePhoneOTP(env, payload)])
  assert.equal(results.filter(Boolean).length, 1)
  await sendPhoneOTP(env, payload, accepted)
  await DB.prepare('UPDATE phone_login_codes SET expires_at=0').run()
  assert.equal(await consumePhoneOTP(env, payload), false)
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
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    code = JSON.parse(options.body).data.code
    return accepted(url, options)
  })
  const call = (path, body) =>
    api.fetch(
      new Request(`${env.APP_ORIGIN}/api/auth/phone-number/${path}`, {
        method: 'POST',
        headers: { Origin: env.APP_ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    )
  assert.equal((await call('send-otp', { phoneNumber: payload.phoneNumber })).status, 200)
  assert.equal((await call('verify', { phoneNumber: payload.phoneNumber, code: '000000' })).status, 400)
  const response = await call('verify', { phoneNumber: payload.phoneNumber, code })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  const { user } = await response.json()
  assert.equal(user.phoneNumberVerified, true)
  assert.equal((await call('verify', { phoneNumber: payload.phoneNumber, code })).status, 400)
  await DB.prepare('DELETE FROM phone_login_codes').run()
  assert.equal((await call('send-otp', { phoneNumber: payload.phoneNumber })).status, 200)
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
