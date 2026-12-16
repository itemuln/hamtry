import { onCleanup, useEffect } from '@hamtry/library'
import './security-screen.css'

export function setupSecurityScreen(root, state) {
  const section = root.querySelector('.security-screen')
  const verification = root.querySelector('.account-verification')
  const sessions = root.querySelector('.account-sessions')
  const originalParent = verification.parentElement
  const title = document.createElement('h1')
  title.textContent = 'Аюулгүй байдал'
  section.append(title, verification, sessions)

  useEffect(() => {
    const user = state.user.get()
    const visible = state.route.get().page === 'security'
    section.hidden = !visible || !user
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
    title.remove()
  })
}
