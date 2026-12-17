import { searchIcon } from '../../components/search-icons.js'
import { onCleanup, useEffect } from '@hamtry/library'
import { currentUser, request } from '../../state/api.js'

export function accountSettingsMarkup() {
  return `<details class="account-settings account-verification">
    <summary>Баталгаажуулалт</summary>
    <div class="verification-rows">
      ${[
        ['phone', 'phone', 'Утасны дугаар', 'data-phone-verify'],
        ['email', 'mail', 'И-мэйл', 'data-send-verification-email'],
        ['liveness', 'face', 'Нүүрний баталгаажуулалт', 'data-camera'],
        ['passkey', 'passkey', 'Passkey', 'data-create-key'],
        ['dan', 'identity', 'ДАН', 'data-verification-start="dan"'],
      ]
        .map(
          ([key, icon, title, attr]) => `<div data-check="${key}">
        <div class="verification-label">${searchIcon(icon)}<span>${title}<small></small></span></div>
        <div class="verification-action"><span class="verified-mark" role="img" aria-label="Баталгаажсан" title="Баталгаажсан" hidden>${searchIcon('verified')}</span>
        <button type="button" ${attr} aria-label="${key === 'liveness' ? 'Нүүрээ баталгаажуулах' : title + ' баталгаажуулах'}" hidden>Баталгаажуулах</button></div>
      </div>`,
        )
        .join('')}
    </div>
    <form class="link-email" hidden>
      <label>И-мэйл хаяг
        <input type="email" name="newEmail" autocomplete="email" maxlength="254" required placeholder="name@example.com">
      </label>
      <label hidden>Баталгаажуулах код
        <input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" disabled required>
      </label>
      <div class="account-settings-actions">
        <button type="submit">Код авах</button>
        <button type="button" hidden>Хаяг засах</button>
      </div>
    </form>
    <div class="account-settings-actions">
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

export function setupAccountSettings(root, { listen, user, toast }) {
  const verification = root.querySelector('.account-verification')
  const sessions = root.querySelector('.account-sessions')
  const emailRow = verification.querySelector('[data-check=email]')
  const start = [...verification.querySelectorAll('[data-verification-start]')]
  const refresh = verification.querySelector('[data-verification-refresh]')
  const link = verification.querySelector('[data-verification-link]')
  const feedback = verification.querySelector('[data-verification-feedback]')
  const devices = sessions.querySelector('ul'),
    deviceStatus = sessions.querySelector('[role="status"]')
  const formatTime = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium', timeStyle: 'short' })
  const emailButton = verification.querySelector('[data-send-verification-email]')
  const linkEmail = verification.querySelector('.link-email')
  emailRow.after(linkEmail)
  emailButton.setAttribute('aria-controls', 'security-link-email')
  linkEmail.id = 'security-link-email'
  const { newEmail, otp } = linkEmail.elements
  const sendCode = linkEmail.querySelector('[type=submit]')
  const editAddress = linkEmail.querySelector('[type=button]')
  function showCode(visible) {
    otp.value = ''
    newEmail.readOnly = visible
    otp.disabled = otp.parentElement.hidden = editAddress.hidden = !visible
    sendCode.textContent = visible ? 'Баталгаажуулах' : 'Код авах'
  }
  let accountId, status, verificationRequest, sessionRequest
  const setStatus = (next) => {
    status = next
    verification.dispatchEvent(new CustomEvent('verification-status', { detail: next }))
    const email = user.get()?.email
    const address = email && !email.endsWith('@phone.hamtry.invalid') ? email : ''
    emailRow.querySelector('small').textContent = address
    emailButton.dataset.address = address
    emailButton.hidden = !next || Boolean(next.email)
    if (address || next?.email || !next) linkEmail.hidden = true
    for (const button of start) {
      const key = button.dataset.verificationStart
      button.hidden = !next || Boolean(next[key])
      button.closest('[data-check]').querySelector('small').textContent =
        next && !next[key] && !next[key + 'Available']
          ? 'Одоогоор боломжгүй'
          : key === 'dan' && next?.danDemo
            ? 'Демо · Бодит ДАН шалгалт хийгдэхгүй'
            : next?.danRequired && !next?.dan
              ? 'Зар нийтлэхэд шаардлагатай'
              : ''
    }
    refresh.hidden = !next?.danAvailable || Boolean(next.danDemo) || Boolean(next.dan)
  }
  const withVerification = async (action) => {
    verificationRequest?.abort()
    const request = new AbortController()
    verificationRequest = request
    const { signal } = request
    feedback.textContent = 'Уншиж байна…'
    for (const button of [...start, refresh, sendCode, editAddress]) button.disabled = true
    try {
      const message = await action(signal)
      if (!signal.aborted) feedback.textContent = message || ''
    } catch (error) {
      if (!signal.aborted) feedback.textContent = error.message
    } finally {
      if (!signal.aborted)
        for (const button of [...start, refresh, sendCode, editAddress]) button.disabled = false
    }
  }
  const loadStatus = async (signal) => {
    const { data } = await request('/api/v1/me/verification', { signal })
    if (!signal.aborted) setStatus(data)
  }
  listen(emailButton, 'click', () => {
    if (emailButton.dataset.address) return
    if (!user.get()?.phoneVerified) {
      feedback.textContent = 'Эхлээд утасны дугаараа баталгаажуулна уу.'
      toast(feedback.textContent)
      return
    }
    if (!linkEmail.hidden) {
      linkEmail.hidden = true
      return
    }
    linkEmail.hidden = false
    feedback.textContent =
      linkEmail.dataset.available === 'true' ? '' : 'И-мэйлээр код илгээх үйлчилгээ одоогоор боломжгүй.'
    if (feedback.textContent) toast(feedback.textContent)
    if (otp.disabled) newEmail.focus()
    else otp.focus()
  })
  const loadSessions = async ({ signal }) => {
    const { data } = await request('/api/v1/me/sessions', { signal })
    if (signal.aborted) return
    devices.replaceChildren(
      ...data.map((device) => {
        const row = document.createElement('li')
        const name = document.createElement('span')
        name.textContent = device.current ? 'Энэ төхөөрөмж' : device.userAgent || 'Бусад төхөөрөмж'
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
      }),
    )
    deviceStatus.textContent = ''
  }
  const runSession = async (action) => {
    sessionRequest?.abort()
    const controller = new AbortController()
    sessionRequest = controller
    deviceStatus.textContent = 'Уншиж байна…'
    try {
      await action(controller)
    } catch (error) {
      if (!controller.signal.aborted) deviceStatus.textContent = error.message
    }
  }
  listen(verification, 'toggle', () => {
    if (verification.open && accountId) void withVerification(loadStatus)
  })
  listen(editAddress, 'click', () => {
    showCode(false)
    feedback.textContent = ''
    newEmail.focus()
  })
  listen(linkEmail, 'submit', (event) => {
    event.preventDefault()
    if (sendCode.disabled || linkEmail.hidden) return
    if (linkEmail.dataset.available !== 'true') {
      // Серверт и-мэйл илгээх тохиргоо (Resend) байхгүй үед чимээгүй зогсохгүй, шалтгааныг мэдэгдэнэ.
      const message = 'И-мэйл илгээх үйлчилгээ одоогоор холбогдоогүй тул код илгээж чадсангүй.'
      feedback.textContent = message
      toast(message)
      return
    }
    const confirming = !otp.disabled
    const address = newEmail.value.trim()
    void withVerification(async (signal) => {
      const action = confirming ? 'change-email' : 'request-email-change'
      let result
      try {
        result = await request('/api/auth/email-otp/' + action, {
          method: 'POST',
          signal,
          body: { newEmail: address, ...(confirming && { otp: otp.value }) },
        })
      } catch (error) {
        if (confirming && error.status === 400) {
          otp.select()
          const message = 'Код буруу эсвэл хугацаа нь дууссан байна. Дахин код авахын тулд хаягаа засна уу.'
          toast(message)
          return message
        }
        // Дарсны дараа юу ч болоогүй мэт харагдахгүйн тулд алдааг toast-оор мэдэгдэнэ.
        toast(
          error.status === 429
            ? 'Хэт олон удаа оролдлоо. Хэдэн минутын дараа дахин оролдоно уу.'
            : `${confirming ? 'И-мэйл баталгаажуулж' : 'Код илгээж'} чадсангүй: ${error.message}`,
        )
        throw error
      }
      if (signal.aborted) return
      if (!confirming) {
        showCode(true)
        otp.focus()
        // Туршилтын горимд (DEMO_EMAIL_OTP) код имэйлээр биш хариунд ирнэ.
        const message = result?.demoCode
          ? `Туршилтын горим · и-мэйл илгээгээгүй. Таны код: ${result.demoCode}`
          : `${address} хаяг руу 6 оронтой код илгээлээ. Шалгана уу.`
        toast(message)
        if (result?.demoCode) return message
        return 'И-мэйлдээ ирсэн 6 оронтой кодыг 5 минутын дотор оруулна уу.'
      }
      const account = await currentUser(signal)
      if (signal.aborted || !account || account.id !== accountId) return
      user.set(account)
      linkEmail.hidden = true
      showCode(false)
      linkEmail.reset()
      setStatus({ ...status, email: account.emailVerified })
      toast('И-мэйл хаягаа баталгаажууллаа.')
      return 'И-мэйл хаягаа баталгаажууллаа.'
    })
  })
  listen(sessions, 'toggle', () => {
    if (sessions.open && accountId) void runSession(loadSessions)
  })
  for (const button of start)
    listen(button, 'click', () => {
      if (!status?.danAvailable) {
        feedback.textContent = 'ДАН үйлчилгээ одоогоор боломжгүй.'
        return
      }
      void withVerification(async (signal) => {
        link.hidden = true
        const { data } = await request(`/api/v1/me/verification/${button.dataset.verificationStart}/start`, {
          method: 'POST',
          signal,
        })
        if (signal.aborted) return
        if (data.verified) {
          await loadStatus(signal)
          return 'ДАН баталгаажлаа.'
        }
        link.href = data.url
        link.hidden = false
        link.focus()
        return 'Шалгалтаа дуусгаад эндээс төлөвөө шалгаарай.'
      })
    })
  listen(refresh, 'click', () => {
    void withVerification(async (signal) => {
      for (const key of ['liveness', 'dan']) {
        if (status?.[`${key}Available`])
          await request(`/api/v1/me/verification/${key}/refresh`, { method: 'POST', signal })
      }
      await loadStatus(signal)
    })
  })
  listen(devices, 'click', (event) => {
    const button = event.target.closest('[data-session-id]')
    if (!button || button.disabled) return
    button.disabled = true
    void runSession(async (controller) => {
      try {
        await request(`/api/v1/me/sessions/${encodeURIComponent(button.dataset.sessionId)}`, {
          method: 'DELETE',
          signal: controller.signal,
        })
        await loadSessions(controller)
        if (!controller.signal.aborted) deviceStatus.textContent = 'Төхөөрөмжөөс гаргалаа.'
      } finally {
        button.disabled = false
      }
    })
  })
  useEffect(() => {
    const next = user.get()?.id
    if (next === accountId) return
    accountId = next
    linkEmail.hidden = emailButton.hidden = true
    showCode(false)
    linkEmail.reset()
    verificationRequest?.abort()
    sessionRequest?.abort()
    verification.open = false
    sessions.open = false
    link.hidden = true
    link.removeAttribute('href')
    devices.replaceChildren()
    feedback.textContent = ''
    deviceStatus.textContent = ''
    for (const button of [...start, refresh, sendCode, editAddress]) button.disabled = false
    setStatus(null)
  })
  onCleanup(() => {
    verificationRequest?.abort()
    sessionRequest?.abort()
  })
}

export function setupAuthActions(root, { listen, clearAccount, toast, onSessionEnded }) {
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
    try {
      status.textContent = (await action()) || ''
    } catch (error) {
      status.textContent = error.message
    } finally {
      button.disabled = false
    }
  }
  listen(
    google,
    'click',
    () =>
      void run(google, feedback, async () => {
        const { url } = await request('/api/auth/sign-in/social', {
          method: 'POST',
          body: { provider: 'google', callbackURL: location.origin + '/#security', disableRedirect: true },
        })
        if (new URL(url).origin !== 'https://accounts.google.com')
          throw new Error('Google-д холбогдож чадсангүй.')
        location.assign(url)
      }),
  )
  listen(recover, 'click', () => {
    const email = form.elements.email
    if (!email.reportValidity()) return
    void run(recover, feedback, async () => {
      await request('/api/auth/request-password-reset', {
        method: 'POST',
        body: { email: email.value, redirectTo: location.origin + '/?recovery=1' },
      })
      return 'Энэ хаягаар бүртгэлтэй бол нууц үг солих холбоос илгээнэ.'
    })
  })
  listen(verify, 'click', () => {
    const email = verify.dataset.address
    if (!email) return
    if (verify.dataset.available !== 'true') {
      verificationFeedback.textContent = 'И-мэйл илгээх үйлчилгээ одоогоор боломжгүй.'
      return
    }
    void run(verify, verificationFeedback, async () => {
      try {
        await request('/api/auth/send-verification-email', {
          method: 'POST',
          body: { email, callbackURL: location.origin + '/#security' },
        })
      } catch (error) {
        // Дарсны дараа юу ч болоогүй мэт харагдахгүйн тулд алдааг toast-оор мэдэгдэнэ.
        toast(error.status === 429 ? 'Хэт олон удаа оролдлоо. Хэдэн минутын дараа дахин оролдоно уу.' : `И-мэйл илгээж чадсангүй: ${error.message}`)
        throw error
      }
      toast(`${email} хаяг руу баталгаажуулах и-мэйл илгээлээ. Шалгана уу.`)
      return 'И-мэйлээ шалгаж, баталгаажуулах холбоос дээр дарна уу.'
    })
  })
  listen(resetDialog, 'hamtry-dialog-close', () => {
    token = null
    resetForm.reset()
  })
  listen(resetForm, 'submit', (event) => {
    event.preventDefault()
    if (!token) return
    void run(resetForm.querySelector('button'), resetFeedback, async () => {
      await request('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword: resetForm.elements.password.value },
      })
      // Нууц үг солигдоход Better Auth хуучин сессүүдийг хүчингүй болгоно.
      clearAccount()
      onSessionEnded()
      resetDialog.close()
      profile.showModal()
      feedback.textContent = 'Нууц үг солигдлоо. Дахин нэвтэрнэ үү.'
    })
  })
  return (features) => {
    google.hidden = !features?.google
    recover.hidden = !features?.email
    verify.dataset.available = String(Boolean(features?.email))
    root.querySelector('.link-email').dataset.available = String(Boolean(features?.linkEmail))
    if (token && features?.email) resetDialog.showModal()
    else if (recovery) {
      profile.showModal()
      feedback.textContent = 'Нууц үг солих холбоосын хугацаа дууссан эсвэл хүчингүй байна.'
    }
  }
}
