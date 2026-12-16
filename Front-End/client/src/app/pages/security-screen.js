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
  const camera = document.createElement('button')
  camera.type = 'button'
  camera.textContent = 'Камерын шалгалт эхлүүлэх'
  const feedback = document.createElement('p')
  feedback.setAttribute('role', 'status')
  const selfie = setupVerification(root, listen, () => {
    feedback.textContent = 'Нүүрний хөдөлгөөний шалгалт амжилттай.'
  })
  listen(camera, 'click', () => selfie.open())
  section.append(title, verification, camera, feedback, sessions)
  let owner

  useEffect(() => {
    const user = state.user.get()
    const visible = state.route.get().page === 'security'
    section.hidden = !visible || !user
    if (!visible || owner !== user?.id) {
      selfie.close()
      feedback.textContent = ''
      owner = user?.id
    }
    if (!visible) return
    if (!user) {
      if (state.connection.get() !== 'loading') root.querySelector('.profile-dialog').showModal()
      return
    }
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
    title.remove()
  })
}
