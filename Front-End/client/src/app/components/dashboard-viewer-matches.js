import './dashboard-carousel.js'
import { useEffect } from '@hamtry/library'
import { request } from '../state/api.js'

class HamtryDashboardViewerMatches extends HTMLElement {
  setup(root, openChat) {
    const carousel = this.querySelector('hamtry-dashboard-carousel')
    const empty = this.querySelector('[data-matches-empty]')
    const status = this.querySelector('[role="status"]')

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
          name.textContent = match.name || `Сонирхогч ${index + 1}`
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
          row.append(name, score, title, chat)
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
