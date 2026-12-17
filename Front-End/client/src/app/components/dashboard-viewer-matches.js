import './dashboard-carousel.js'
import { useEffect } from '@hamtry/library'
import { request } from '../state/api.js'
import { profileHighlights, profileInterests } from '../pages/account/profile-details.js'

const interestLabel = (key) => profileInterests.find(([id]) => id === key)

// Профайлын зураг эсвэл нэрийн эхний үсэг; нэр/зураг чат үүссэний дараа л ирнэ.
function avatar(name, photo) {
  const box = document.createElement('span')
  box.className = 'viewer-match-avatar'
  box.setAttribute('aria-hidden', 'true')
  if (photo) {
    const img = document.createElement('img')
    img.src = photo
    img.alt = ''
    img.addEventListener('error', () => img.replaceWith(name.slice(0, 1)))
    box.append(img)
  } else box.textContent = name.slice(0, 1)
  return box
}

class HamtryDashboardViewerMatches extends HTMLElement {
  setup(root, openChat) {
    const carousel = this.querySelector('hamtry-dashboard-carousel')
    const empty = this.querySelector('[data-matches-empty]')
    const status = this.querySelector('[role="status"]')
    const details = this.querySelector('.viewer-profile-dialog')
    const showProfile = (match, name) => {
      const { profile } = match
      details.setAttribute('heading', name)
      const body = document.createElement('div')
      body.className = 'viewer-profile'
      const head = document.createElement('div')
      head.className = 'viewer-profile-head'
      const intro = document.createElement('div')
      intro.append(Object.assign(document.createElement('strong'), { textContent: name }))
      if (profile.occupation) intro.append(Object.assign(document.createElement('span'), { textContent: profile.occupation }))
      intro.append(Object.assign(document.createElement('small'), { textContent: `${match.score}% тохирно · ${match.title}` }))
      head.append(avatar(name, profile.photo), intro)
      body.append(head)
      if (profile.bio) body.append(Object.assign(document.createElement('p'), { textContent: profile.bio }))
      const facts = document.createElement('dl')
      for (const [key, label] of profileHighlights) {
        const value = profile.values[key]
        if (!value || key === 'occupation') continue
        facts.append(
          Object.assign(document.createElement('dt'), { textContent: label }),
          Object.assign(document.createElement('dd'), { textContent: value }),
        )
      }
      if (facts.children.length) body.append(facts)
      const chips = profile.interests.map(interestLabel).filter(Boolean)
      if (chips.length) {
        const list = document.createElement('ul')
        list.className = 'viewer-profile-interests'
        for (const [, icon, label] of chips) list.append(Object.assign(document.createElement('li'), { textContent: `${icon} ${label}` }))
        body.append(list)
      }
      const checks = [profile.phoneVerified && 'Утас баталгаажсан', profile.emailVerified && 'И-мэйл баталгаажсан'].filter(Boolean)
      if (checks.length) body.append(Object.assign(document.createElement('small'), { textContent: checks.join(' · ') }))
      if (!profile.bio && !facts.children.length && !chips.length)
        body.append(Object.assign(document.createElement('p'), { textContent: 'Профайлын мэдээлэл оруулаагүй байна.' }))
      details.replaceChildren(body)
      details.showModal()
    }

    useEffect(() => {
      carousel.cards = []
      empty.hidden = true
      const route = root.state.route.get()
      const user = root.state.user.get()
      this.hidden = !user || route.page !== 'dashboard' || (route.section && route.section !== 'home')
      if (this.hidden) return

      const controller = new AbortController()
      const { signal } = controller
      status.textContent = 'Тохирлыг ачаалж байна…'
      request('/api/v1/me/viewer-matches', { signal }).then(({ data }) => {
        if (signal.aborted) return
        carousel.cards = data.map((match, index) => {
          const row = document.createElement('li')
          row.dataset.cardId = match.viewerId
          const name = document.createElement('strong')
          const score = document.createElement('span')
          const title = document.createElement('small')
          const chat = document.createElement('button')
          const more = document.createElement('button')
          name.textContent = match.name || `Сонирхогч ${index + 1}`
          const job = document.createElement('small')
          job.textContent = match.profile.occupation || 'Мэргэжил оруулаагүй'
          const interests = document.createElement('span')
          interests.className = 'viewer-match-interests'
          interests.textContent = match.profile.interests
            .map(interestLabel)
            .filter(Boolean)
            .slice(0, 3)
            .map(([, icon]) => icon)
            .join(' ')
          more.type = 'button'
          more.textContent = 'Профайл дэлгэрэнгүй'
          more.setAttribute('aria-label', `${name.textContent} · Профайл дэлгэрэнгүй`)
          more.addEventListener('click', () => showProfile(match, name.textContent))
          score.textContent = `${match.score}% тохирно`
          title.textContent = match.title
          chat.type = 'button'
          chat.textContent = 'Чат руу орох'
          chat.setAttribute('aria-label', `${name.textContent} · Чат руу орох`)
          chat.addEventListener('click', async () => {
            if (match.chatId) { openChat(match.chatId); return }
            chat.disabled = true
            status.textContent = ''
            try {
              const { data } = await request('/api/v1/chats', {
                method: 'POST', body: { listingId: match.listingId, viewerId: match.viewerId }, signal,
              })
              if (!signal.aborted) openChat(data.id)
            } catch (error) {
              if (!signal.aborted) status.textContent = error.message
            } finally {
              chat.disabled = false
            }
          })
          const actions = document.createElement('div')
          actions.className = 'viewer-match-actions'
          actions.append(chat, more)
          row.append(avatar(name.textContent, match.profile.photo), name, job, score, interests, title, actions)
          return row
        })
        empty.hidden = data.length > 0
        status.textContent = ''
      }).catch(error => {
        if (!signal.aborted) status.textContent = error.message
      })
      return () => controller.abort()
    })
  }
}

customElements.define('hamtry-dashboard-viewer-matches', HamtryDashboardViewerMatches)
