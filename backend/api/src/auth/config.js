import { resendReady, sendResend, templates } from '../integrations/resend.js'
import { emailOTP } from 'better-auth/plugins/email-otp'
import { APIError as AuthAPIError } from 'better-auth/api'
import { ERROR, ApiError, errorMessage } from '../utils/errors.js'
import { captcha } from 'better-auth/plugins/captcha'
import { betterAuth } from 'better-auth'
import { passkey } from '@better-auth/passkey'
import { phoneNumber } from 'better-auth/plugins/phone-number'
import { sendPhoneOTP, consumePhoneOTP } from '../integrations/verify-mn.js'
import { requireActiveAccount } from './account-policy.js'

export function trustedOrigins(env, origin) {
  return [
    ...new Set(
      [env.APP_ORIGIN || origin, ...(env.TRUSTED_ORIGINS || '').split(',')]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ]
}

// DEMO_EMAIL_OTP=true: Resend холбогдоогүй локал орчинд код имэйлээр биш хариунд буцна.
// Зөвхөн loopback хаяг дээр идэвхжинэ, production-д хэзээ ч ажиллахгүй.
export const emailCodeDemo = (env, origin) =>
  env.DEMO_EMAIL_OTP === 'true' &&
  !resendReady(env) &&
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname)

export function authFeatures(env, origin) {
  const canonical = !env.APP_ORIGIN || env.APP_ORIGIN === origin
  return {
    passkey: Boolean(
      env.AUTH_SECRET?.length >= 32 &&
        env.APP_ORIGIN === origin &&
        (origin.startsWith('https://') || new URL(origin).hostname === 'localhost'),
    ),
    phone: Boolean(env.VERIFY_MN_API_KEY),
    google: canonical && Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    email:
      canonical && Boolean(env.AUTH_MAILER || (env.AUTH_EMAIL && env.AUTH_EMAIL_FROM) || resendReady(env)),
    linkEmail: canonical && (resendReady(env) || emailCodeDemo(env, origin)),
    turnstileSiteKey: env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null,
  }
}

async function sendAccountEmail(env, kind, { user, url }) {
  if (user.email.endsWith('@phone.hamtry.invalid')) return
  try {
    if (!env.AUTH_MAILER) {
      const verify = kind === 'verify-email'
      const subject = verify ? 'И-мэйл баталгаажуулах' : 'Нууц үг солих'
      if (resendReady(env)) {
        await sendResend(env, {
          to: user.email,
          template: { id: verify ? templates.verify : templates.reset, variables: { ACTION_URL: url } },
        })
      } else {
        await env.AUTH_EMAIL.send({
          from: env.AUTH_EMAIL_FROM,
          to: user.email,
          subject: `Hamtry · ${subject}`,
          text: `${subject} холбоосыг ${verify ? 60 : 30} минутын дотор нээнэ үү.\n\n${url}`,
        })
      }
      return
    }
    const result = await env.AUTH_MAILER.fetch('https://mailer.internal/account-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, to: user.email, url }),
      signal: AbortSignal.timeout(10000),
      redirect: 'manual',
    })
    if (!result.ok)
      console.error(JSON.stringify({ event: 'account_email_failed', kind, status: result.status }))
  } catch {
    console.error(JSON.stringify({ event: 'account_email_failed', kind }))
  }
}

// Зөвхөн утсаар бүртгүүлсэн хэрэглэгч анхны хаягаа баталгаажуулах үед ашиглана.
function linkEmailPlugin(env, origin, onCode) {
  return emailOTP({
    otpLength: 6,
    expiresIn: 300,
    allowedAttempts: 5,
    storeOTP: 'hashed',
    changeEmail: { enabled: true },
    disableSignUp: true,
    async sendVerificationOTP({ email, otp }) {
      if (emailCodeDemo(env, origin)) return onCode(otp)
      try {
        await sendResend(env, {
          to: email,
          template: { id: templates.code, variables: { CODE: otp } },
        })
      } catch {
        throw new AuthAPIError('SERVICE_UNAVAILABLE', { message: 'Email delivery failed' })
      }
    },
  })
}

export function createAuth(env, origin, execution, linkEmail = false, onChallenge, onEmailCode) {
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) throw new ApiError(503, ERROR.AUTH_NOT_CONFIGURED)
  const features = authFeatures(env, origin)
  return betterAuth({
    appName: 'Hamtry',
    baseURL: env.APP_ORIGIN || origin,
    basePath: '/api/auth',
    secret: env.AUTH_SECRET,
    database: env.DB,
    plugins: [
      ...(features.passkey
        ? [
            passkey({
              rpName: 'Hamtry',
              rpID: new URL(origin).hostname,
              origin,
              authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
              registration: { requireSession: true },
              authentication: {
                async afterVerification({ verification }) {
                  const key = await env.DB.prepare('SELECT userId FROM passkey WHERE credentialID=?')
                    .bind(verification.authenticationInfo.credentialID)
                    .first()
                  if (!key) throw new AuthAPIError('UNAUTHORIZED')
                  try {
                    await requireActiveAccount(env.DB, key.userId)
                  } catch (error) {
                    if (error.status === 403) throw new AuthAPIError('FORBIDDEN')
                    throw error
                  }
                },
              },
            }),
          ]
        : []),
      ...(linkEmail && features.linkEmail ? [linkEmailPlugin(env, origin, onEmailCode)] : []),
      ...(features.phone
        ? [
            phoneNumber({
              otpLength: 6,
              expiresIn: 300,
              allowedAttempts: 5,
              requireVerification: true,
              phoneNumberValidator: (value) => /^[1-9][0-9]{7}$/.test(value),
              sendOTP: async (data) => {
                try {
                  const challenge = await sendPhoneOTP(env, data)
                  onChallenge?.(challenge)
                } catch (error) {
                  const limited = error instanceof ApiError && error.status === 429
                  const code = limited ? ERROR.AUTH_RATE_LIMIT : ERROR.VERIFICATION_UNAVAILABLE
                  throw new AuthAPIError(limited ? 'TOO_MANY_REQUESTS' : 'SERVICE_UNAVAILABLE', {
                    code,
                    message: errorMessage(code),
                  })
                }
              },
              verifyOTP: (data) => consumePhoneOTP(env, data),
              signUpOnVerification: {
                getTempEmail: (value) => `${value}@phone.hamtry.invalid`,
                getTempName: () => 'Хэрэглэгч',
              },
            }),
          ]
        : []),
      ...(features.turnstileSiteKey
        ? [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: env.TURNSTILE_SECRET_KEY,
              siteKey: features.turnstileSiteKey,
              endpoints: ['/sign-up/email'],
            }),
          ]
        : []),
    ],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 1800,
      revokeSessionsOnPasswordReset: true,
      ...(features.email && {
        sendResetPassword: (payload) => sendAccountEmail(env, 'reset-password', payload),
      }),
    },
    ...(features.email && {
      emailVerification: {
        sendOnSignUp: true,
        expiresIn: 3600,
        sendVerificationEmail: (payload) => sendAccountEmail(env, 'verify-email', payload),
      },
    }),
    ...(features.google && {
      socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } },
    }),
    user: { additionalFields: { role: { type: 'string', defaultValue: 'user', input: false } } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    disabledPaths: ['/list-sessions'],
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 60,
      customRules: {
        '/phone-number/send-otp': { window: 60, max: 3 },
        '/phone-number/verify': { window: 60, max: 10 },
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 3 },
        '/passkey/generate-register-options': { window: 60, max: 10 },
        '/passkey/generate-authenticate-options': { window: 60, max: 15 },
        '/passkey/verify-registration': { window: 60, max: 10 },
        '/passkey/verify-authentication': { window: 60, max: 10 },
        '/request-password-reset': { window: 300, max: 3 },
        '/email-otp/request-email-change': { window: 300, max: 3 },
        '/email-otp/change-email': { window: 300, max: 10 },
        '/send-verification-email': { window: 300, max: 3 },
      },
    },
    advanced: {
      ...(execution && { backgroundTasks: { handler: (promise) => execution.waitUntil(promise) } }),
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: (env.APP_ORIGIN || origin).startsWith('https:'),
      },
    },
    trustedOrigins: trustedOrigins(env, origin),
  })
}
