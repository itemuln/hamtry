import assert from 'node:assert/strict'
import { test } from 'node:test'
import { api } from '../src/app.js'
import { authFeatures } from '../src/auth/config.js'
import { sendResend } from '../src/integrations/resend.js'
import { testDatabase } from './d1.js'

const origin = 'https://hamtry.test'
const mail = { RESEND_API_KEY: 'unit-test', RESEND_FROM: 'Hamtry <support@hamtry.test>' }
const address = 'reader@example.org'

function setup(t, { site = origin, vars = mail } = {}) {
  const DB = testDatabase()
  t.after(() => DB.close())
  const env = {
    ...vars,
    DB,
    APP_ORIGIN: site,
    AUTH_SECRET: 'hamtry-test-secret-'.repeat(3),
    VERIFY_MN_API_KEY: 'test-provider',
  }
  const emails = [],
    tasks = []
  let sms,
    cookie = ''
  t.mock.method(globalThis, 'fetch', async (url, options) => {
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
    assert.equal(url, 'https://api.resend.com/emails')
    assert.equal(options.redirect, 'manual')
    assert.equal(options.headers.get('Authorization'), 'Bearer unit-test')
    assert.equal(body.from, mail.RESEND_FROM)
    emails.push(body)
    return Response.json({ id: 'accepted' })
  })
  async function call(path, body) {
    const res = await api.fetch(
      new Request(site + path, {
        method: body ? 'POST' : 'GET',
        headers: { Origin: site, 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(body),
      }),
      env,
      { waitUntil: (promise) => tasks.push(promise) },
    )
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
    await Promise.all(tasks)
    return res
  }
  async function login() {
    const phoneNumber = '99112233'
    sms = (await (await call('/api/auth/phone-number/send-otp', { phoneNumber })).json()).challenge.code
    assert.equal((await call('/api/auth/phone-number/verify', { phoneNumber, code: sms })).status, 200)
  }
  return { call, login, emails, env }
}

test('email stays disabled without credentials or on a noncanonical origin', () => {
  assert.equal(authFeatures({ RESEND_FROM: mail.RESEND_FROM }, origin).email, false)
  assert.equal(authFeatures({ ...mail, APP_ORIGIN: origin }, 'https://other.test').linkEmail, false)
  assert.equal(authFeatures(mail, origin).email, true)
})

test('phone users can attach their first email only after proving ownership', async (t) => {
  const { call, login, emails, env } = setup(t)
  const send = '/api/auth/email-otp/request-email-change'
  const confirm = '/api/auth/email-otp/change-email'
  const body = { newEmail: address }
  assert.equal((await call(send, body)).status, 401)
  await login()
  assert.equal((await call('/api/auth/email-otp/send-verification-otp', { email: address })).status, 404)
  assert.equal((await call(send, body)).status, 200)
  assert.equal(emails.length, 1)
  assert.deepEqual(emails[0].to, [address])
  const otp = emails[0].template.variables.CODE
  const row = await env.DB.prepare(
    "SELECT value FROM verification WHERE identifier LIKE '%change-email%'",
  ).first()
  assert.ok(row && !row.value.includes(otp))
  const wrong = otp === '123456' ? '654321' : '123456'
  assert.equal((await call(confirm, { ...body, otp: wrong })).status, 400)
  assert.equal((await call(confirm, { ...body, otp })).status, 200)
  const { data } = await (await call('/api/v1/me')).json()
  assert.equal(data.email, address)
  assert.ok(data.emailVerified)
  assert.equal((await call(send, { newEmail: 'other@example.org' })).status, 403)
})

test('demo email code works only on loopback without Resend and never sends mail', async (t) => {
  const site = 'http://localhost:8787'
  const vars = { DEMO_EMAIL_OTP: 'true' }
  assert.equal(authFeatures({ ...vars, APP_ORIGIN: site }, site).linkEmail, true)
  assert.equal(authFeatures({ ...vars, APP_ORIGIN: origin }, origin).linkEmail, false)
  const { call, login, emails } = setup(t, { site, vars })
  await login()
  const send = '/api/auth/email-otp/request-email-change'
  const response = await call(send, { newEmail: address })
  assert.equal(response.status, 200)
  const { demoCode } = await response.json()
  assert.match(demoCode, /^\d{6}$/)
  assert.equal(emails.length, 0)
  assert.equal(
    (await call('/api/auth/email-otp/change-email', { newEmail: address, otp: demoCode })).status,
    200,
  )
  const { data } = await (await call('/api/v1/me')).json()
  assert.equal(data.email, address)
  assert.ok(data.emailVerified)
})

test('verification and password reset use the Hamtry sender and canonical URLs', async (t) => {
  const { call, emails } = setup(t)
  const user = { email: address, password: 'unit-test-password', name: 'User' }
  assert.equal((await call('/api/auth/sign-up/email', user)).status, 200)
  assert.equal((await call('/api/auth/send-verification-email', { email: address })).status, 200)
  assert.equal((await call('/api/auth/request-password-reset', { email: address })).status, 200)
  assert.equal(emails.length, 3)
  assert.ok(emails[0].template.variables.ACTION_URL.includes(origin + '/api/auth/verify-email?'))
  assert.ok(emails[2].template.variables.ACTION_URL.includes(origin + '/api/auth/reset-password/'))
  for (const item of emails) assert.deepEqual(item.to, [address])
})

test('provider failures are retryable without exposing message data or following redirects', async (t) => {
  const keys = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    keys.push(options.headers.get('Idempotency-Key'))
    assert.equal(options.redirect, 'manual')
    return new Response('private data', { status: keys.length === 1 ? 302 : 429 })
  })
  for (const code of [302, 429])
    await assert.rejects(sendResend(mail, { to: address, template: { id: 'unit-test' } }, 'notification/1'), {
      message: `Email delivery failed (${code})`,
    })
  await assert.rejects(sendResend(mail, { to: '1234@phone.hamtry.invalid' }))
  assert.deepEqual(keys, ['notification/1', 'notification/1'])
})

test('auth retries temporary errors under one key and stops on a bad request', async (t) => {
  const keys = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    keys.push(options.headers.get('Idempotency-Key'))
    if (keys.length === 1) throw Error('network')
    if (keys.length === 2) return Response.json({ id: 'accepted' })
    return Response.json({ statusCode: 422, message: 'private data' }, { status: 422 })
  })
  const message = { to: address, template: { id: 'unit-test' } }
  assert.equal(await sendResend(mail, message), 'accepted')
  await assert.rejects(sendResend(mail, message), { message: 'Email delivery failed (422)' })
  assert.equal(keys.length, 3)
  assert.ok(keys[0] && keys[0] === keys[1])
  assert.notEqual(keys[1], keys[2])
})
