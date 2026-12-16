import { searchIcon } from '../components/search-icons.js'
import { setupVerification } from './selfie-verification.js'
import { listen, onCleanup, useEffect } from '@hamtry/library'
import './security-screen.css'

export function setupSecurityScreen(root, state) {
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
  const renderProgress = user => {
    const steps = [user?.phoneVerified, status?.email ?? user?.emailVerified, status?.liveness, status?.passkey, status?.dan]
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
  section.append(title, progress, verification, camera, feedback, sessions)
  let owner

  useEffect(() => {
    const user = state.user.get()
    const visible = state.route.get().page === 'security'
    section.hidden = !visible || !user
    if (!visible || owner !== user?.id) {
      selfie.close()
      feedback.textContent = ''
      if (owner !== user?.id) status = null
      owner = user?.id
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
    originalParent.append(verification, sessions)
    selfie.close()
    camera.remove()
    feedback.remove()
    progress.remove()
    title.remove()
  })
}
