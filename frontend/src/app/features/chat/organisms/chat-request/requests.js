import { request } from '../../../../shared/http/client.js'

export function setupRequests({ session, page, find, updateDashboardCounts, status, selectRequests, show }) {
  const changeConsent = async (thread, state) => {
    const id = thread.id,
      account = session.userId
    const buttons = gate.querySelectorAll('button')
    for (const button of buttons) button.disabled = true
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(id)}/identity`, {
        method: 'PUT',
        body: { state },
      })
      if (session.userId !== account) return
      const chat = session.chats.find((item) => item.id === id)
      if (chat) chat.identity_state = data.identity_state
      updateDashboardCounts()
      if (session.selected !== id || page.hidden) return
      selectRequests(state === 'private')
      await show(id)
    } catch (error) {
      if (session.userId === account && session.selected === id) status(error.message)
    } finally {
      for (const button of buttons) button.disabled = false
    }
  }
  const gate = find('.chat-request')
  // Өрөөтэй, хамтрагч хайж буй тал нь owner; өрөө хайгч нь seeker.
  // Эзэмшигч өрөө хайгчийн нэрийг шууд харна. Эсрэг чиглэлд зөвшөөрөл хэрэгтэй.
  const isRoommateSeeker = (thread) => Boolean(session.userId && thread?.owner_id === session.userId)
  const consentFor = (thread) => thread?.identity_state || 'pending'
  const sharedIdentity = (thread) => isRoommateSeeker(thread) || thread?.identity_state === 'shared'
  const peerPhoto = (thread) =>
    thread.has_avatar && sharedIdentity(thread) ? `/api/v1/chats/${encodeURIComponent(thread.id)}/avatar` : ''
  const displayName = (thread) => (sharedIdentity(thread) ? thread.other_name : 'Нууцлалтай хэрэглэгч')
  return { changeConsent, gate, isRoommateSeeker, consentFor, sharedIdentity, peerPhoto, displayName }
}
