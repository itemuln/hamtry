import { changeMapMode, mapModes } from './map-modes.js'
import { createServicePois } from './map-services.js'
import { createListingBuildings } from './listing-buildings.js'
import { createMapTheme } from './map-theme.js'
import { HamtryElement, emit, listen, onCleanup, required, signal, useEffect } from '@hamtry/library'
import { validLocation } from '../../../../shared/geo/location.js'
import css from './apartment-map.css?inline'
const sheet = new CSSStyleSheet(); sheet.replaceSync(css)
export class HamtryApartmentMap extends HamtryElement {
  entries = signal([])
  selected = signal('')
  point = signal(null)
  status = signal('idle')
  get listings() { return this.entries.get() }
  set listings(value) { this.entries.set(value || []) }
  get selectedId() { return this.selected.get() }
  set selectedId(value) { this.selected.set(value || '') }
  get location() { return this.point.get() }
  set location(value) { this.point.set(validLocation(value) ? value : null) }
  render() {
    this.root.adoptedStyleSheets = [sheet]
    this.root.innerHTML = '<div class="map-frame"><div class="map" role="region" aria-label="Орон сууцны газрын зураг"></div><div class="map-tools"><button type="button" class="fit">Бүх байрыг харах ↗</button></div><div class="map-status" role="status"><span></span><button type="button" class="retry" hidden>Дахин ачаалах</button></div></div>'
  }
  setup() {
    const pick = this.hasAttribute('pick-location')
    const singleRoom = this.hasAttribute('single-room')
    let active = true, loading = false, controller, timer, buildings, services, theme
    const toolbar = document.createElement('div')
    if (singleRoom) {
      toolbar.className = 'map-toolbar'
      toolbar.innerHTML = mapModes
      toolbar.hidden = true
      required('.map-frame', this.root).append(toolbar)
      const modes = toolbar.querySelectorAll('[data-mode]')
      for (const button of modes) listen(button, 'click', () => {
        for (const option of modes) option.setAttribute('aria-pressed', String(option === button))
        changeMapMode(controller, buildings, button.dataset.mode)
      })
      listen(toolbar, 'keydown', event => {
        const menu = toolbar.querySelector('details[open]')
        if (event.key !== 'Escape' || !menu) return
        event.stopPropagation()
        menu.open = false
        menu.querySelector('summary').focus()
      })
    }
    required('.map-tools', this.root).hidden = pick || singleRoom
    const dispose = () => {
      clearTimeout(timer)
      toolbar.hidden = true
      buildings?.dispose()
      services?.dispose()
      theme?.dispose()
      controller?.dispose()
      controller = this.controller = buildings = services = theme = undefined
    }
    onCleanup(() => { active = false; dispose(); toolbar.remove() })
    const load = async () => {
      if (loading || controller) return
      loading = true; this.status.set('loading')
      try {
        const module = await import('./map-renderer.js')
        if (!active) return
        const mapSheet = new CSSStyleSheet(); mapSheet.replaceSync(module.mapCss)
        this.root.adoptedStyleSheets = [mapSheet, sheet]
        controller = module.createApartmentMap(required('.map', this.root), {
          pick,
          initialItems: singleRoom ? this.listings : [],
          style: singleRoom ? 'protomaps' : 'positron',
          onSelect: id => { this.selectedId = id; emit(this, 'hamtry-map-select', { id }) },
          onLocation: location => { this.location = location; emit(this, 'hamtry-location-pick', { location }) },
          onReady: () => {
            if (!active) return
            clearTimeout(timer)
            if (singleRoom) {
              const { map } = controller
              theme = createMapTheme(map)
              services = createServicePois(map, { toolbar })
              buildings = createListingBuildings(map, this.root, () => {
                this.root.querySelector('.home-pin')?.click()
              }, { onLift: (id, meters) => controller?.setLift(id, meters) })
              buildings.update(this.listings, this.selectedId)
              const mode = toolbar.querySelector('[aria-pressed=true]').dataset.mode
              changeMapMode(controller, buildings, mode, mode === 'city')
              toolbar.hidden = false
            } else if (!pick) controller.fit(this.listings)
            this.status.set('ready')
          },
          onError: () => { if (this.status.get() !== 'ready') this.status.set('error') },
          showListingDetails: this.hasAttribute('show-listing-details'),
        })
        this.controller = controller
        controller.update(this.listings, this.selectedId, this.location)
        timer = setTimeout(() => { if (active && this.status.get() !== 'ready') this.status.set('error') }, 15000)
      } catch { if (active) this.status.set('error') }
      finally { loading = false }
    }
    const intersection = new IntersectionObserver(entries => { if (entries[0].isIntersecting) void load() }, { rootMargin: '100px' })
    intersection.observe(this); onCleanup(() => intersection.disconnect())
    const resize = new ResizeObserver(() => controller?.resize()); resize.observe(this); onCleanup(() => resize.disconnect())
    listen(required('.fit', this.root), 'click', () => controller?.fit(this.listings))
    listen(required('.retry', this.root), 'click', () => {
      dispose()
      required('.map', this.root).replaceChildren(); void load()
    })
    useEffect(() => {
      const items = this.listings, selected = this.selectedId, location = this.location
      controller?.update(items, selected, location)
      buildings?.update(items, selected)
      const status = this.status.get()
      this.dataset.mapState = status
      required('.map-status', this.root).hidden = status === 'ready'
      required('.map-status span', this.root).textContent = status === 'error' ? pick ? 'Газрын зураг ачаалсангүй. Доорх координатаар байршлаа оруулна уу.' : 'Газрын зураг ачаалсангүй. Зар болон зургуудыг жагсаалтаас үзэж болно.' : 'Газрын зураг ачаалж байна…'
      required('.retry', this.root).hidden = status !== 'error'
    })
  }
}
