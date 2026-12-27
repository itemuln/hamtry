import { dashboardAccess } from '../../access.js'
import '../dashboard-carousel/dashboard-carousel.js'
import { useEffect } from '@hamtry/library'
import { request } from '../../../../shared/http/client.js'
import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'
import { profileHighlights, profileInterests, profileIcon, profileIcons } from '../../../account/molecules/profile-details/profile-details.js'

const interestLabel = (key) => profileInterests.find(([id]) => id === key)

// Профайлын зураг эсвэл нэрийн эхний үсэг; нэр/зураг чат үүссэний дараа л ирнэ.
function matchReasons({ breakdown }) {
  if (!breakdown) return []
  const labels = []
  if (breakdown.age) labels.push({
    match: 'Насны бүлэг тохирсон', outside: 'Насны бүлэг зөрсөн', unknown: 'Насны бүлэг тодорхойгүй',
  }[breakdown.age])
  const interests = breakdown.interests
  if (interests) labels.push(interests.known
    ? `Сонирхол ${interests.matched.length}/${interests.total} · ${interests.matched.map(key => interestLabel(key)?.[2]).join(', ')}`.replace(/ · $/, '')
    : 'Сонирхлоо оруулаагүй')
  if (breakdown.room !== undefined) labels.push(`Өрөөний тохирол ${breakdown.room}%`)
  return labels
}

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
      const back = document.createElement('button')
      back.type = 'button'
      back.className = 'viewer-profile-back'
      back.textContent = '← Буцах'
      back.addEventListener('click', () => details.close())
      body.append(back)
      const head = document.createElement('div')
      head.className = 'viewer-profile-head'
      const intro = document.createElement('div')
      intro.append(Object.assign(document.createElement('strong'), { textContent: name }))
      if (profile.occupation) intro.append(Object.assign(document.createElement('span'), { textContent: profile.occupation }))
      intro.append(Object.assign(document.createElement('small'), { textContent: `${match.score}% тохирно · ${match.title}` }))
      head.append(avatar(name, profile.photo), intro)
      body.append(head)
      for (const reason of matchReasons(match)) body.append(Object.assign(document.createElement('small'), { textContent: reason }))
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
        for (const [, icon, label] of chips) {
          const item = document.createElement('li')
          item.innerHTML = profileIcon(profileIcons[icon])
          item.append(document.createTextNode(label))
          list.append(item)
        }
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
      details.close()
      carousel.cards = []
      empty.hidden = true
      const route = root.state.route.get()
      const user = root.state.user.get()
      this.hidden = !user || dashboardAccess(root.state.published.get()) !== 'dashboard' || route.page !== 'dashboard' || (route.section && route.section !== 'home')
      if (this.hidden) return

      const controller = new AbortController()
      const { signal } = controller
      status.textContent = 'Тохирлыг ачаалж байна…'
      request('/api/v1/me/viewer-matches', { signal }).then(({ data }) => {
        if (signal.aborted) return
        carousel.cards = data.map((match, index) => {
          const { profile } = match
          const label = match.name || `Сонирхогч ${index + 1}`
          const row = document.createElement('li')
          row.className = 'viewer-match-card'
          row.dataset.cardId = match.viewerId
          const photo = avatar(label, profile.photo)
          photo.classList.add('viewer-match-photo')
          const name = document.createElement('strong')
          name.textContent = label
          if (profile.phoneVerified || profile.emailVerified)
            name.insertAdjacentHTML('beforeend', `<span class="viewer-match-verified" title="Баталгаажсан">${searchIcon('verified')}</span>`)
          const about = document.createElement('p')
          about.textContent = profile.occupation || profile.bio || 'Профайлын мэдээлэл оруулаагүй'
          const meta = document.createElement('small')
          meta.textContent = `${match.score}% тохирно`
          const chat = document.createElement('hamtry-button')
          chat.setAttribute('size', 'sm')
          chat.textContent = 'Чат'
          chat.setAttribute('aria-label', `${label} · Чат руу орох`)
          const more = document.createElement('hamtry-button')
          more.setAttribute('size', 'sm')
          more.setAttribute('variant', 'outline')
          more.textContent = 'Профайл'
          more.setAttribute('aria-label', `${label} · Профайл дэлгэрэнгүй`)
          more.addEventListener('click', () => showProfile(match, label))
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
          const footer = document.createElement('div')
          footer.className = 'viewer-match-footer'
          const actions = document.createElement('div')
          actions.className = 'viewer-match-actions'
          actions.append(chat, more)
          footer.append(meta, actions)
          row.append(photo, name, about)
          const reasons = matchReasons(match)
          if (reasons.length) {
            const summary = document.createElement('div')
            summary.className = 'viewer-match-reasons'
            summary.textContent = reasons.join(' · ')
            row.append(summary)
          }
          row.append(footer)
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
