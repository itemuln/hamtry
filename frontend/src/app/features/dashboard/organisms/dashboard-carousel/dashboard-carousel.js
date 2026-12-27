import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'

class HamtryDashboardCarousel extends HTMLElement {
  #track
  #controls
  #index = 0

  connectedCallback() {
    if (this.#track) return
    this.innerHTML = `<ol class="dashboard-carousel-track" role="list"></ol>
      <div class="dashboard-carousel-controls" hidden>
        <button type="button" aria-label="Өмнөх карт">${searchIcon('next')}</button>
        <button type="button" aria-label="Дараагийн карт">${searchIcon('next')}</button>
      </div>`
    this.#track = this.querySelector('ol')
    this.#controls = this.querySelector('.dashboard-carousel-controls')
    this.#track.setAttribute('aria-labelledby', this.getAttribute('aria-labelledby'))
    if ('onscrollend' in this.#track) {
      this.#track.addEventListener('scrollend', () => this.#settle())
    } else {
      let idle
      this.#track.addEventListener('scroll', () => {
        clearTimeout(idle)
        idle = setTimeout(() => this.#settle(), 120)
      }, { passive: true })
    }
    const [previous, next] = this.#controls.querySelectorAll('button')
    previous.addEventListener('click', (event) => this.#move(-1, event))
    next.addEventListener('click', (event) => this.#move(1, event))
  }

  set cards(cards) {
    const currentId = this.#track.children[this.#index]?.dataset.cardId
    const looping = cards.length > 1
    const selected = Math.max(0, cards.findIndex(card => card.dataset.cardId === currentId))
    this.hidden = !cards.length
    this.#controls.hidden = !looping
    this.#track.replaceChildren(...(looping ? [
      cards.at(-1).cloneNode(true), ...cards, cards[0].cloneNode(true),
    ] : cards))
    this.#index = selected + Number(looping)
    this.#activate()
    if (cards.length) this.#center('instant')
  }

  #offset(card) {
    const viewport = this.#track.getBoundingClientRect()
    const bounds = card.getBoundingClientRect()
    return bounds.left + bounds.width / 2 - viewport.left - this.#track.clientWidth / 2
  }

  #center(behavior) {
    const left = this.#track.scrollLeft + this.#offset(this.#track.children[this.#index])
    this.#track.scrollTo({ left, behavior })
  }

  #activate() {
    const cards = [...this.#track.children]
    cards.forEach((card, index) => {
      const clone = cards.length > 1 && (index === 0 || index === cards.length - 1)
      if (clone) card.setAttribute('aria-hidden', 'true')
      card.inert = clone || index !== this.#index
    })
  }

  #settle() {
    const cards = [...this.#track.children]
    if (cards.length < 2 || !this.#track.clientWidth) return
    const distances = cards.map(card => Math.abs(this.#offset(card)))
    this.#index = distances.indexOf(Math.min(...distances))
    if (this.#wrap()) this.#center('instant')
    this.#activate()
  }

  #wrap() {
    const last = this.#track.children.length - 1
    if (this.#index > 0 && this.#index < last) return false
    this.#index = this.#index === 0 ? last - 1 : 1
    return true
  }

  #move(direction, event) {
    if (this.#wrap()) this.#center('instant')
    this.#index += direction
    const smooth = event.detail > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches
    this.#center(smooth ? 'smooth' : 'instant')
  }
}

customElements.define('hamtry-dashboard-carousel', HamtryDashboardCarousel)
