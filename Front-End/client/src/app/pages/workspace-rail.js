import { listen } from '@hamtry/library'

export function setupRail(rail, toggle) {
  const setOpen = expanded => {
    rail.classList.toggle('is-expanded', expanded)
    rail.classList.toggle('is-dismissed', !expanded)
    toggle.setAttribute('aria-expanded', String(expanded))
    toggle.setAttribute('aria-label', expanded ? 'Хажуугийн цэсийг хураах' : 'Хажуугийн цэсийг дэлгэх')
  }
  listen(toggle, 'click', () => setOpen(!rail.classList.contains('is-expanded')))
  listen(rail, 'click', event => {
    if (event.target.closest('a')) setOpen(false)
  })
  listen(rail, 'pointerleave', () => rail.classList.remove('is-dismissed'))
  listen(rail, 'keydown', event => {
    if (event.key === 'Tab') rail.classList.remove('is-dismissed')
    if (event.key === 'Escape') {
      toggle.focus()
      setOpen(false)
    }
  })
  listen(document, 'pointerdown', event => {
    if (rail.classList.contains('is-expanded') && !event.composedPath().includes(rail)) setOpen(false)
  })
}
