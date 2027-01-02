import { HamtryElement, listen, onCleanup, required, signal, useEffect } from '@hamtry/library'
import { readPhoto } from '../../media/media-store.js'
import css from './photo-tour.css?inline'
const sheet = new CSSStyleSheet(); sheet.replaceSync(css)

// Энгийн зургийг 360/3D гэж харуулахгүй. Өрөө ба тухайн өрөөний зургуудын хооронд шилжинэ.
export class HamtryPhotoTour extends HamtryElement {
  data = signal([])
  selected = signal('')
  index = signal(0)
  status = signal('idle')
  get rooms() { return this.data.get() }
  set rooms(value) { this.data.set(value || []); this.selected.set(value?.[0]?.id || ''); this.index.set(0) }
  render() {
    this.root.adoptedStyleSheets = [sheet]
    this.root.innerHTML = '<div class="gallery"><div class="mosaic"></div><p class="empty" role="status" hidden>Энэ зарын өрөөний зураг нэмэгдээгүй байна.</p><span class="count" aria-hidden="true"></span><button class="show-all" type="button" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="2.5" r="1.5"/><circle cx="8" cy="2.5" r="1.5"/><circle cx="13.5" cy="2.5" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="13.5" cy="8" r="1.5"/><circle cx="2.5" cy="13.5" r="1.5"/><circle cx="8" cy="13.5" r="1.5"/><circle cx="13.5" cy="13.5" r="1.5"/></g></svg>Бүх зургийг харах</button></div><section class="photo-tour" hidden><h4>Зургийн аялал</h4><div class="room-cards"></div></section><dialog class="lightbox" aria-label="Зургийн цомог"><button class="close" type="button" aria-label="Хаах">✕</button><div class="tour"><div class="room-tabs" role="group" aria-label="Өрөө сонгох"></div><div class="viewport"><img><p class="feedback" role="status" aria-live="polite"></p><div class="navigation"><button class="previous" type="button" aria-label="Өмнөх зураг">‹</button><button class="next" type="button" aria-label="Дараагийн зураг">›</button></div><p class="caption" aria-live="polite"></p><div class="dots" aria-hidden="true"></div></div></div></dialog>'
  }
  setup() {
    const step = direction => {
      const room = this.rooms.find(room => room.id === this.selected.get())
      if (room) this.index.set(index => Math.max(0, Math.min(room.photos.length - 1, index + direction)))
    }
    const dialog = required('dialog', this.root)
    // Зургийг lightbox-д нээж, сонгосон өрөө/зураг рүү шилжүүлнэ.
    const open = (roomId, photoIndex) => {
      this.selected.set(roomId); this.index.set(photoIndex)
      if (!dialog.open) dialog.showModal()
    }
    listen(required('.close', this.root), 'click', () => dialog.close())
    // Dialog-ийн гадна (backdrop) дээр дарахад хаана.
    listen(dialog, 'click', event => { if (event.target === dialog) dialog.close() })
    listen(required('.show-all', this.root), 'click', () => { const room = this.rooms.find(room => room.photos.length); if (room) open(room.id, 0) })
    listen(required('.mosaic', this.root), 'click', event => {
      const tile = event.target.closest('[data-room]')
      if (tile) open(tile.dataset.room, Number(tile.dataset.index))
    })
    listen(required('.room-cards', this.root), 'click', event => {
      const card = event.target.closest('[data-room]')
      if (card) open(card.dataset.room, 0)
    })
    // Mosaic болон өрөөний картын зургууд: Blob URL-ийг effect солигдоход чөлөөлнө.
    useEffect(() => {
      const rooms = this.rooms
      const all = rooms.flatMap(room => room.photos.map((photo, index) => ({ room, photo, index })))
      const shown = all.slice(0, this.hasAttribute('wide') ? 5 : 3)
      const mosaic = required('.mosaic', this.root)
      mosaic.dataset.count = String(shown.length)
      required('.empty', this.root).hidden = shown.length > 0
      required('.show-all', this.root).hidden = !all.length || (this.hasAttribute('wide') && all.length === 1)
      const counter = required('.count', this.root); counter.hidden = all.length === 0; counter.textContent = `1 / ${all.length}`
      const cards = required('.room-cards', this.root)
      const tourSection = required('.photo-tour', this.root)
      const roomsWithPhotos = rooms.filter(room => room.photos.length)
      tourSection.hidden = this.hasAttribute('wide') || roomsWithPhotos.length < 2
      const urls = []; let active = true
      onCleanup(() => { active = false; urls.forEach(url => URL.revokeObjectURL(url)) })
      const fill = (image, photo) => {
        const apply = url => { if (active) image.src = url }
        if (photo.blob) { const url = URL.createObjectURL(photo.blob); urls.push(url); apply(url); return }
        if (photo.src) { apply(photo.src); return }
        void readPhoto(photo.id).then(blob => {
          if (!blob) return
          const url = URL.createObjectURL(blob)
          if (!active) { URL.revokeObjectURL(url); return }
          urls.push(url); image.src = url
        }).catch(() => {})
      }
      mosaic.replaceChildren(...shown.map(({ room, photo, index }) => {
        const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'tile'
        tile.dataset.room = room.id; tile.dataset.index = String(index)
        tile.setAttribute('aria-label', `${room.name} — ${photo.caption || 'зураг'} (томруулах)`)
        const image = document.createElement('img'); image.alt = ''; image.loading = photo === shown[0].photo ? 'eager' : 'lazy'; fill(image, photo)
        tile.append(image); return tile
      }))
      cards.replaceChildren(...(tourSection.hidden ? [] : roomsWithPhotos).map(room => {
        const card = document.createElement('button'); card.type = 'button'; card.className = 'room-card'; card.dataset.room = room.id
        const image = document.createElement('img'); image.alt = ''; image.loading = 'lazy'; fill(image, room.photos[0])
        const label = document.createElement('span'); label.textContent = room.name
        card.append(image, label); return card
      }))
    })
    listen(required('.previous', this.root), 'click', () => step(-1))
    listen(required('.next', this.root), 'click', () => step(1))
    listen(required('.room-tabs', this.root), 'click', event => {
      const button = event.target.closest('[data-room]')
      if (button) { this.selected.set(button.dataset.room); this.index.set(0) }
    })
    // Утсан дээр зүүн/баруун шудрахад зураг солигдоно.
    let touchX = null
    const viewport = required('.viewport', this.root)
    listen(viewport, 'touchstart', event => { touchX = event.touches[0].clientX }, { passive: true })
    listen(viewport, 'touchend', event => {
      if (touchX === null) return
      const delta = event.changedTouches[0].clientX - touchX; touchX = null
      if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1)
    })
    listen(this.root, 'keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault(); step(event.key === 'ArrowRight' ? 1 : -1)
    })
    useEffect(() => {
      const rooms = this.rooms, selected = this.selected.get(), index = this.index.get()
      const tabs = required('.room-tabs', this.root)
      if ([...tabs.children].map(button => button.dataset.room).join(',') !== rooms.map(room => room.id).join(',')) {
        tabs.replaceChildren(...rooms.map(room => { const button = document.createElement('button'); button.type = 'button'; button.dataset.room = room.id; button.textContent = room.name; return button }))
      }
      tabs.hidden = this.hasAttribute('hide-single-room-label') && rooms.length < 2
      for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.room === selected))
      const room = rooms.find(room => room.id === selected), photo = room?.photos[index]
      const previous = required('.previous', this.root), next = required('.next', this.root)
      const focused = this.root.activeElement
      previous.disabled = !room || index === 0
      next.disabled = !room || index >= room.photos.length - 1
      // Захын зурагт товч disabled болоход keyboard focus-ийг ажиллах товчид үлдээнэ.
      if (focused === next && next.disabled && !previous.disabled) previous.focus()
      if (focused === previous && previous.disabled && !next.disabled) next.focus()
      required('.caption', this.root).textContent = room ? `${tabs.hidden ? '' : room.name + ' · '}${index + 1} / ${room.photos.length}` : 'Зураг оруулаагүй'
      // Зургийн цэгүүд: идэвхтэй зураг тод, бусад нь бүдэг харагдана.
      const dots = required('.dots', this.root), count = room?.photos.length || 0
      if (dots.children.length !== count) dots.replaceChildren(...Array.from({ length: count }, () => document.createElement('i')))
      for (const [position, dot] of [...dots.children].entries()) dot.classList.toggle('is-active', position === index)
      dots.hidden = count < 2
      const image = required('.viewport img', this.root); image.alt = room ? `${room.name} — ${photo?.caption || 'өрөөний зураг'}` : ''
      image.removeAttribute('src'); this.status.set(photo ? 'loading' : 'empty')
      let active = true, url
      // Effect солигдоход өмнөх object URL-ийг чөлөөлж, хоцорсон async үр дүнг үл тооно.
      onCleanup(() => { active = false; if (url) URL.revokeObjectURL(url) })
      if (!photo) return
      if (photo.blob) { url = URL.createObjectURL(photo.blob); image.src = url; this.status.set('ready'); return }
      if (photo.src) { image.src = photo.src; this.status.set('ready'); return }
      void readPhoto(photo.id).then(blob => {
        if (!active) return
        if (!blob) { this.status.set('missing'); return }
        url = URL.createObjectURL(blob); image.src = url; this.status.set('ready')
      }).catch(() => { if (active) this.status.set('missing') })
    })
    useEffect(() => {
      const status = this.status.get()
      required('.viewport img', this.root).hidden = status !== 'ready'
      const feedback = required('.feedback', this.root)
      feedback.hidden = status === 'ready'
      feedback.textContent = status === 'loading' ? 'Зураг ачаалж байна…' : status === 'missing' ? 'Энэ хөтөч дээр зураг олдсонгүй.' : 'Энэ зарын өрөөний зураг нэмэгдээгүй байна.'
      this.dataset.tourState = status
    })
    listen(required('.viewport img', this.root), 'error', () => this.status.set('missing'))
  }
}
