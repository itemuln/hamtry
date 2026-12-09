import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'

export function accountSettingsMarkup() {
  return `<details class="account-settings account-verification">
    <summary>Баталгаажуулалт</summary>
    <dl>
      <dt>И-мэйл</dt><dd data-verification="email"></dd>
      <dt>Нүүрний баталгаажуулалт</dt><dd data-verification="liveness"></dd>
      <dt>ДАН</dt><dd data-verification="dan"></dd>
    </dl>
    <div class="account-settings-actions">
      <button type="button" data-send-verification-email hidden>И-мэйл баталгаажуулах</button>
      <button type="button" data-verification-start="liveness" hidden>Нүүрээ баталгаажуулах</button>
      <button type="button" data-verification-start="dan" hidden>ДАН-аар баталгаажуулах</button>
      <button type="button" data-verification-refresh hidden>Төлөв шалгах</button>
      <a data-verification-link target="_blank" rel="noopener noreferrer" hidden>Баталгаажуулах цонх нээх</a>
    </div>
    <p data-verification-feedback role="status"></p>
  </details>
  <details class="account-settings account-sessions">
    <summary>Нэвтэрсэн төхөөрөмжүүд</summary>
    <ul aria-label="Нэвтэрсэн төхөөрөмжүүд"></ul>
    <p role="status"></p>
  </details>`
}

export function setupAccountSettings(root, { listen, user }) {
  const verification = root.querySelector('.account-verification')
  const sessions = root.querySelector('.account-sessions')
  const fields = [...verification.querySelectorAll('[data-verification]')]
  const start = [...verification.querySelectorAll('[data-verification-start]')]
  const refresh = verification.querySelector('[data-verification-refresh]')
  const link = verification.querySelector('[data-verification-link]')
  const feedback = verification.querySelector('[data-verification-feedback]')
  const devices = sessions.querySelector('ul'), deviceStatus = sessions.querySelector('[role="status"]')
  const formatTime = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium', timeStyle: 'short' })
  const emailButton = verification.querySelector('[data-send-verification-email]')
  let accountId, status, verificationRequest, sessionRequest
  const setStatus = (next) => {
    status = next
    for (const field of fields) {
      const key = field.dataset.verification
      const available = key === 'email' || next?.[`${key}Available`]
      const required = key === 'dan' && next?.danRequired
      field.textContent = next?.[key] ? 'Баталгаажсан' : !next ? '—'
        : `${available ? 'Баталгаажаагүй' : 'Одоогоор боломжгүй'}${required ? ' · Зар нийтлэхэд шаардлагатай' : ''}`
    }
    for (const button of start) {
      const key = button.dataset.verificationStart
      button.hidden = !next?.[`${key}Available`] || next[key]
    }
    refresh.hidden = !next?.livenessAvailable && !next?.danAvailable
  }
  const withVerification = async (action) => {
    verificationRequest?.abort()
    const request = new AbortController()
    verificationRequest = request
    const { signal } = request
    feedback.textContent = 'Уншиж байна…'
    for (const button of [...start, refresh]) button.disabled = true
    try {
      const message = await action(signal)
      if (!signal.aborted) feedback.textContent = message || ''
    } catch (error) {
      if (!signal.aborted) feedback.textContent = error.message
    } finally {
      if (!signal.aborted) for (const button of [...start, refresh]) button.disabled = false
    }
  }
  const loadStatus = async signal => {
    const { data } = await request('/api/v1/me/verification', { signal })
    if (!signal.aborted) emailButton.disabled = data.email
    if (!signal.aborted) setStatus(data)
  }
  const loadSessions = async ({ signal }) => {
    const { data } = await request('/api/v1/me/sessions', { signal })
    if (signal.aborted) return
    devices.replaceChildren(...data.map(device => {
      const row = document.createElement('li')
      const name = document.createElement('span')
      name.textContent = device.current ? 'Энэ төхөөрөмж' : (device.userAgent || 'Бусад төхөөрөмж')
      const date = document.createElement('small')
      const updatedAt = new Date(device.updatedAt)
      date.textContent = Number.isNaN(updatedAt.getTime()) ? '' : formatTime.format(updatedAt)
      row.append(name, date)
      if (!device.current) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = 'Гарах'
        button.dataset.sessionId = device.id
        row.append(button)
      }
      return row
    }))
    deviceStatus.textContent = ''
  }
  const runSession = async action => {
    sessionRequest?.abort()
    const controller = new AbortController()
    sessionRequest = controller
    deviceStatus.textContent = 'Уншиж байна…'
    try { await action(controller) }
    catch (error) { if (!controller.signal.aborted) deviceStatus.textContent = error.message }
  }
  listen(verification, 'toggle', () => {
    if (verification.open && accountId) void withVerification(loadStatus)
  })
  listen(sessions, 'toggle', () => {
    if (sessions.open && accountId) void runSession(loadSessions)
  })
  for (const button of start) listen(button, 'click', () => {
    void withVerification(async signal => {
      link.hidden = true
      const { data } = await request(`/api/v1/me/verification/${button.dataset.verificationStart}/start`, { method: 'POST', signal })
      if (signal.aborted) return
      link.href = data.url
      link.hidden = false
      link.focus()
      return 'Шалгалтаа дуусгаад эндээс төлөвөө шалгаарай.'
    })
  })
  listen(refresh, 'click', () => {
    void withVerification(async signal => {
      for (const key of ['liveness', 'dan']) {
        if (status?.[`${key}Available`]) await request(`/api/v1/me/verification/${key}/refresh`, { method: 'POST', signal })
      }
      await loadStatus(signal)
    })
  })
  listen(devices, 'click', event => {
    const button = event.target.closest('[data-session-id]')
    if (!button || button.disabled) return
    button.disabled = true
    void runSession(async controller => {
      try {
        await request(`/api/v1/me/sessions/${encodeURIComponent(button.dataset.sessionId)}`, { method: 'DELETE', signal: controller.signal })
        await loadSessions(controller)
        if (!controller.signal.aborted) deviceStatus.textContent = 'Төхөөрөмжөөс гаргалаа.'
      } finally { button.disabled = false }
    })
  })
  useEffect(() => {
    const next = user.get()?.id
    if (next === accountId) return
    accountId = next
    verificationRequest?.abort()
    sessionRequest?.abort()
    verification.open = false
    sessions.open = false
    link.hidden = true
    link.removeAttribute('href')
    devices.replaceChildren()
    feedback.textContent = ''
    deviceStatus.textContent = ''
    for (const button of [...start, refresh]) button.disabled = false
    setStatus(null)
  })
  onCleanup(() => { verificationRequest?.abort(); sessionRequest?.abort() })
}

export function setupAuthActions(root, { listen, clearAccount, onSessionEnded }) {
  const profile = root.querySelector('.profile-dialog')
  const form = root.querySelector('.account-form')
  const feedback = form.querySelector('.account-feedback')
  const google = form.querySelector('[data-google-signin]')
  const recover = form.querySelector('[data-request-reset]')
  const verify = root.querySelector('[data-send-verification-email]')
  const verificationFeedback = root.querySelector('[data-verification-feedback]')
  const resetDialog = root.querySelector('.account-reset-dialog')
  const resetForm = resetDialog.querySelector('form')
  const resetFeedback = resetForm.querySelector('[role="status"]')
  const callback = new URL(location.href)
  const recovery = callback.searchParams.get('recovery') === '1'
  let token = recovery ? callback.searchParams.get('token') : null
  if (recovery) {
    callback.searchParams.delete('recovery')
    callback.searchParams.delete('token')
    callback.searchParams.delete('error')
    history.replaceState(history.state, '', callback)
  }
  const run = async (button, status, action) => {
    button.disabled = true
    status.textContent = 'Хүлээнэ үү…'
    try { status.textContent = await action() || '' }
    catch (error) { status.textContent = error.message }
    finally { button.disabled = false }
  }
  listen(google, 'click', () => void run(google, feedback, async () => {
    const { url } = await request('/api/auth/sign-in/social', {
      method: 'POST', body: { provider: 'google', callbackURL: location.origin + '/#rooms', disableRedirect: true }
    })
    if (new URL(url).origin !== 'https://accounts.google.com') throw new Error('Google-д холбогдож чадсангүй.')
    location.assign(url)
  }))
  listen(recover, 'click', () => {
    const email = form.elements.email
    if (!email.reportValidity()) return
    void run(recover, feedback, async () => {
      await request('/api/auth/request-password-reset', {
        method: 'POST', body: { email: email.value, redirectTo: location.origin + '/?recovery=1' }
      })
      return 'Энэ хаягаар бүртгэлтэй бол нууц үг солих холбоос илгээнэ.'
    })
  })
  listen(verify, 'click', () => {
    const email = root.querySelector('.account-email').textContent
    if (!email) return
    void run(verify, verificationFeedback, async () => {
      await request('/api/auth/send-verification-email', {
        method: 'POST', body: { email, callbackURL: location.origin + '/#rooms' }
      })
      return 'И-мэйлээ шалгаж, баталгаажуулах холбоос дээр дарна уу.'
    })
  })
  listen(resetDialog, 'hamtry-dialog-close', () => { token = null; resetForm.reset() })
  listen(resetForm, 'submit', event => {
    event.preventDefault()
    if (!token) return
    void run(resetForm.querySelector('button'), resetFeedback, async () => {
      await request('/api/auth/reset-password', {
        method: 'POST', body: { token, newPassword: resetForm.elements.password.value }
      })
      // Нууц үг солигдоход Better Auth хуучин сессүүдийг хүчингүй болгоно.
      clearAccount()
      onSessionEnded()
      resetDialog.close()
      profile.showModal()
      feedback.textContent = 'Нууц үг солигдлоо. Дахин нэвтэрнэ үү.'
    })
  })
  return features => {
    google.hidden = !features?.google
    recover.hidden = !features?.email
    verify.hidden = !features?.email
    if (token && features?.email) resetDialog.showModal()
    else if (recovery) {
      profile.showModal()
      feedback.textContent = 'Нууц үг солих холбоосын хугацаа дууссан эсвэл хүчингүй байна.'
    }
  }
}
