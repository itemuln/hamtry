import { searchIcon } from '../components/search-icons.js'
import { setupVerification } from './selfie-verification.js'
import { listen, onCleanup, useEffect } from '@hamtry/library'
import { deletePasskey, listPasskeys, supportsPasskeys, usePasskey } from '../state/passkeys.js'
import './security-screen.css'

export function setupSecurityScreen(root, state, passkeyReady) {
  const section = root.querySelector('.security-screen')
  const verification = root.querySelector('.account-verification')
  const sessions = root.querySelector('.account-sessions')
  const originalParent = verification.parentElement
  const title = document.createElement('h1')
  title.textContent = 'Аюулгүй байдал'
  const progress = document.createElement('section')
  progress.className = 'security-progress'
  progress.innerHTML = `<div>Баталгаажуулалтын явц <strong></strong></div>
    <progress max="100" aria-label="Баталгаажуулалтын явц"></progress>
    <ol><li>Утас</li><li>И-мэйл</li><li>Нүүр</li><li>Passkey</li><li>ДАН</li></ol>`
  const symbols = ['phone', 'mail', 'face', 'passkey', 'identity']
  progress.querySelectorAll('li').forEach((step, index) => step.insertAdjacentHTML('afterbegin', searchIcon(symbols[index])))
  for (const [block, symbol] of [[verification, 'shield'], [sessions, 'devices']]) {
    const summary = block.querySelector('summary')
    if (!summary.querySelector('svg')) summary.insertAdjacentHTML('afterbegin', searchIcon(symbol))
  }
  let status
  let hasPasskey = false
  const renderProgress = user => {
    const steps = [user?.phoneVerified, status?.email ?? user?.emailVerified, status?.liveness, hasPasskey, status?.dan]
    const percent = steps.filter(Boolean).length * 20
    progress.querySelector('strong').textContent = percent + '%'
    progress.querySelector('progress').value = percent
    progress.querySelectorAll('li').forEach((li, index) => {
      li.classList.toggle('complete', Boolean(steps[index]))
      li.setAttribute('aria-label', li.textContent + (steps[index] ? ' баталгаажсан' : ' баталгаажаагүй'))
    })
  }
  listen(verification, 'verification-status', event => {
    status = event.detail
    renderProgress(state.user.get())
  })
  const camera = document.createElement('button')
  camera.type = 'button'
  camera.innerHTML = searchIcon('face') + 'Камерын шалгалт эхлүүлэх'
  const feedback = document.createElement('p')
  feedback.setAttribute('role', 'status')
  const selfie = setupVerification(root, listen, () => {
    verification.dispatchEvent(new Event('toggle'))
    feedback.textContent = 'Нүүрний хөдөлгөөний шалгалт амжилттай.'
  })
  listen(camera, 'click', () => selfie.open())
  const passkeys = document.createElement('details')
  passkeys.className = 'account-settings account-passkeys'
  passkeys.hidden = true
  passkeys.innerHTML = `<summary>${searchIcon('passkey')}Passkey</summary>
    <ul aria-label="Бүртгэлтэй passkey"></ul>
    <div class="account-settings-actions"><button type="button" data-add-passkey>Passkey нэмэх</button></div>
    <p role="status"></p>`
  const list = passkeys.querySelector('ul')
  const add = passkeys.querySelector('[data-add-passkey]')
  const passkeyStatus = passkeys.querySelector('[role="status"]')
  const formatDate = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium' })
  const canCreate = supportsPasskeys()
  add.hidden = !canCreate
  let passkeyRequest
  const updatePasskeys = async (change) => {
    if (passkeyRequest) return
    const controller = new AbortController()
    const { signal } = controller
    passkeyRequest = controller
    const buttons = [...passkeys.querySelectorAll('button')]
    buttons.forEach(button => { button.disabled = true })
    passkeyStatus.textContent = 'Уншиж байна…'
    try {
      const message = await change?.(signal)
      const keys = await listPasskeys(signal)
      if (signal.aborted) return
      hasPasskey = keys.length > 0
      renderProgress(state.user.get())
      list.replaceChildren(...keys.map(key => {
        const row = document.createElement('li')
        const label = document.createElement('span')
        const date = document.createElement('small')
        const remove = document.createElement('button')
        label.textContent = key.name || 'Passkey'
        const created = new Date(key.createdAt)
        date.textContent = key.createdAt && !Number.isNaN(created.getTime()) ? formatDate.format(created) : ''
        remove.type = 'button'
        remove.textContent = 'Устгах'
        remove.dataset.passkeyId = key.id
        remove.setAttribute('aria-label', `${label.textContent} ${date.textContent} устгах`.replace(/\s+/g, ' '))
        row.append(label, date, remove)
        return row
      }))
      passkeyStatus.textContent = message || [
        hasPasskey ? '' : 'Бүртгэлтэй passkey алга.',
        canCreate ? '' : 'Энэ хөтчөөс passkey нэмэх боломжгүй.',
      ].filter(Boolean).join(' ')
    } catch (error) {
      if (!signal.aborted) passkeyStatus.textContent = error.message
    } finally {
      if (passkeyRequest === controller) {
        passkeyRequest = null
        buttons.forEach(button => { button.disabled = false })
      }
    }
  }
  const resetPasskeys = () => {
    passkeyRequest?.abort()
    passkeyRequest = null
    add.disabled = false
    list.replaceChildren()
    passkeyStatus.textContent = ''
    hasPasskey = false
  }
  listen(add, 'click', () => updatePasskeys(async signal => {
    await usePasskey('registration', signal)
    return 'Passkey нэмэгдлээ.'
  }))
  listen(list, 'click', event => {
    const id = event.target.closest('button')?.dataset.passkeyId
    if (id && window.confirm('Энэ passkey-г устгах уу?')) {
      void updatePasskeys(async signal => {
        await deletePasskey(id, signal)
        return 'Passkey устгагдлаа.'
      })
    }
  })
  listen(passkeys, 'toggle', () => {
    if (passkeys.open && !passkeys.hidden && !section.hidden) void updatePasskeys()
  })
  listen(root, 'hamtry-passkey-added', () => {
    if (!section.hidden && !passkeys.hidden) void updatePasskeys()
  })
  section.append(title, progress, verification, camera, feedback, passkeys, sessions)
  let owner
  let securityVisible = false

  useEffect(() => {
    const user = state.user.get()
    const visible = state.route.get().page === 'security'
    section.hidden = !visible || !user
    const changed = owner !== user?.id
    if (!visible || changed) {
      selfie.close()
      feedback.textContent = ''
      if (changed) status = null
      owner = user?.id
    }
    if (changed || (!visible && securityVisible)) resetPasskeys()
    const shouldLoad = Boolean(user && visible && (changed || !securityVisible))
    securityVisible = visible
    if (shouldLoad) {
      const account = user.id
      void passkeyReady.then(enabled => {
        if (!enabled || section.hidden || state.user.get()?.id !== account) return
        passkeys.hidden = false
        void updatePasskeys()
      })
    }
    if (!visible) return
    if (!user) {
      if (state.connection.get() !== 'loading') root.querySelector('.profile-dialog').showModal()
      return
    }
    renderProgress(user)
    verification.querySelector('[data-phone-status]').textContent = user.phoneVerified
      ? 'Баталгаажсан'
      : 'Баталгаажаагүй'
    verification.open = true
  })

  onCleanup(() => {
    resetPasskeys()
    originalParent.append(verification, sessions)
    selfie.close()
    camera.remove()
    feedback.remove()
    passkeys.remove()
    progress.remove()
    title.remove()
  })
}
