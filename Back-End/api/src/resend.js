import { Resend } from 'resend'

export const resendReady = (env) => Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM?.trim())

// Resend дээр нийтэлсэн Hamtry загварууд.
export const templates = {
  verify: '38e12a1b-bad9-4bf1-bb7d-dfa539d47e1a',
  reset: '3a7f9df4-2767-49ca-a9d1-a75280cc97fe',
  notification: '45b3b285-875f-4b9b-8119-6c06dde1c5c4',
  code: '2858c0b0-0dd3-4df0-8b04-98ed5a42c1d8',
}

function retryDelay(value, attempt) {
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now()
  return Math.max(250 * 2 ** attempt, Number.isFinite(delay) ? delay : 0)
}

// Баталгаажуулалтын оролдлого бүрд тусдаа түлхүүр үүсгэнэ.
// Мэдэгдлийн дараалал дахин оролдохдоо анхны үйл явдлын түлхүүрийг ашиглана.
export async function sendResend(env, { to, subject, template }, eventKey) {
  if (!resendReady(env)) throw Error('Email delivery not configured')
  if (!to || /@phone\.hamtry\.invalid$|[\r\n,<>]/i.test(to)) throw Error('Invalid recipient')

  const client = new Resend(env.RESEND_API_KEY)
  const message = { from: env.RESEND_FROM, to: [to], subject, template }
  const idempotencyKey = eventKey ?? 'auth/' + crypto.randomUUID()
  const deadline = Date.now() + 24000
  for (let attempt = 0; ; attempt++) {
    const { data, error, headers } = await client.emails.send(message, {
      idempotencyKey,
      redirect: 'manual',
      signal: AbortSignal.timeout(Math.max(1, Math.min(12000, deadline - Date.now()))),
    })
    if (data?.id) {
      console.info(JSON.stringify({ event: 'email_accepted', id: data.id }))
      return data.id
    }
    const code = error?.statusCode
    const transient = code === null || code === 429 || (code >= 500 && code < 600)
    const delay = retryDelay(headers?.['retry-after'], attempt)
    if (eventKey || !transient || attempt >= 2 || Date.now() + delay >= deadline) {
      throw Error(`Email delivery failed (${code || 'network'})`)
    }
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}
