const decode = (value) =>
  Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const encode = (value) =>
  btoa(String.fromCharCode(...value))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
const json = (value) => encode(new TextEncoder().encode(JSON.stringify(value)))

export function validPushEndpoint(value) {
  try {
    const url = new URL(value)
    const host = url.hostname
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.hash &&
      (['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(host) ||
        host.endsWith('.web.push.apple.com') ||
        host.endsWith('.notify.windows.com'))
    )
  } catch {
    return false
  }
}

export async function sendWebPush(env, device, notificationId, now = Date.now(), send = fetch) {
  const url = new URL(device.endpoint)
  if (!validPushEndpoint(url.href)) return 'expired'
  const publicKey = decode(env.ACTIVITY_PUSH_KEY)
  if (publicKey.length !== 65 || publicKey[0] !== 4) throw new Error('Invalid Web Push public key')
  const key = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      d: env.ACTIVITY_VAPID_PRIVATE_KEY,
      x: encode(publicKey.slice(1, 33)),
      y: encode(publicKey.slice(33)),
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const token = [
    json({ typ: 'JWT', alg: 'ES256' }),
    json({ aud: url.origin, exp: Math.floor(now / 1000) + 3600, sub: env.ACTIVITY_VAPID_SUBJECT }),
  ].join('.')
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(token),
  )
  const topic = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(notificationId))
  const response = await send(url.href, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${token}.${encode(new Uint8Array(signature))}, k=${env.ACTIVITY_PUSH_KEY}`,
      Topic: encode(new Uint8Array(topic).slice(0, 16)),
      TTL: '300',
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  })
  await response.body?.cancel()
  if (response.status === 404 || response.status === 410) return 'expired'
  if (!response.ok) throw new Error(`Web Push status ${response.status}`)
  return 'sent'
}
