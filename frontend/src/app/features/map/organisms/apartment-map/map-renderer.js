import { Map as LibreMap, Marker, NavigationControl, Popup, addProtocol, setWorkerUrl } from 'maplibre-gl'
import { Protocol } from 'pmtiles'
import { DETAIL_ZOOM, groupPrices } from './price-groups.js'
import { protomapsStyle, UB_BOUNDS, CITY_ZOOM } from './map-style.js'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import mapCss from 'maplibre-gl/dist/maplibre-gl.css?inline'
setWorkerUrl(workerUrl)
// PMTiles архивыг HTTP range request-ээр уншдаг protocol; нэг л удаа бүртгэнэ.
addProtocol('pmtiles', new Protocol().tile)
export { mapCss }

const priceFormat = new Intl.NumberFormat('mn-MN')

// Нэг координатад олон зар байвал ойртуулсны дараа жагсаалтаар сонгоно.
function layoutPrices(map, markers, selected, highlighted) {
  const items = Array.from(markers.values(), marker => marker.getElement().listing)
  for (const { members } of groupPrices(items, location => map.project(location), selected)) {
    const [item, ...others] = members
    for (const other of others) markers.get(other.id).getElement().hidden = true
    const button = markers.get(item.id).getElement()
    button.hidden = false
    button.members = members
    const grouped = members.length > 1
    const saved = members.some(entry => entry.saved)
    const price = priceFormat.format(item.price)
    const label = grouped && selected !== item.id ? `${members.length} зар` : `${price}₮${grouped ? ` +${others.length}` : ''}`
    const text = saved ? `♥ ${label}` : label
    if (button.firstChild.textContent !== text) button.firstChild.textContent = text
    button.classList.toggle('is-cluster', grouped)
    button.classList.toggle('is-highlighted', members.some(entry => entry.id === highlighted))
    const description = grouped
      ? `${members.length} зар · ${map.getZoom() < DETAIL_ZOOM ? 'Томруулж харах' : 'Жагсаалтаас сонгох'}`
      : `${item.title} — ${item.district}, сарын түрээс ${price} төгрөг`
    button.setAttribute('aria-label', saved ? `${description}, хадгалсан` : description)
  }
}

function listingBounds(points) {
  const lng = points.map(point => point[0]), lat = points.map(point => point[1])
  return [[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]]
}

// `style: 'protomaps'` нь Улаанбаатарын PMTiles архив (map-style.js); бусад утга OpenFreeMap style.
// Attribution-ийг MapLibre native control харуулна.
export function createApartmentMap(container, { initialItems = [], pick, onSelect, onLocation, onReady, onError, showListingDetails = false, style = 'positron', zoom = 12.5, pitch = 0, bearing = 0 }) {
  const map = new LibreMap({ container,
    ...(style === 'protomaps' ? { maxBounds: UB_BOUNDS, maxPitch: 55, maxZoom: 19 } : {}), style: style === 'protomaps' ? protomapsStyle(document.documentElement.dataset.appearance) : `https://tiles.openfreemap.org/styles/${style}`, center: [106.917, 47.918], zoom, pitch, bearing, attributionControl: true, cooperativeGestures: true,
    locale: {
      'Map.Title': 'Газрын зураг', 'NavigationControl.ZoomIn': 'Газрын зураг томруулах', 'NavigationControl.ZoomOut': 'Газрын зураг жижигрүүлэх',
      'AttributionControl.ToggleAttribution': 'Газрын зургийн эх сурвалж',
      'CooperativeGesturesHandler.MacHelpText': '⌘ дарж байгаад гүйлгэж томруулна',
      'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl дарж байгаад гүйлгэж томруулна',
      'CooperativeGesturesHandler.MobileHelpText': 'Хоёр хуруугаар газрын зургийг хөдөлгөнө',
    },
  })
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
  // Камерыг эхний frame-ээс өмнө тааруулж нэг харагдацын tile л татна.
  if (initialItems.length && container.clientWidth && container.clientHeight) {
    map.fitBounds(listingBounds(initialItems.map(item => item.location)), { padding: 65, maxZoom: pitch ? CITY_ZOOM : 15, pitch, bearing, duration: 0 })
  }
  map.on('load', onReady)
  map.on('error', onError)
  const markers = new globalThis.Map(), lifts = new globalThis.Map()
  // Барилгын өргөлт (метр) → дэлгэцийн пиксел: нэг пикселийн метр = 78271.5·cos(lat)/2^zoom, босоо өргөлт камерын налуугийн sin-ээр харагдана.
  const placeLift = id => {
    const marker = markers.get(id); if (!marker) return
    const meters = (lifts.get(id) || 0) * Math.max(0, Math.min(1, (map.getZoom() - 13) / 3))
    const metersPerPixel = 78271.517 * Math.cos(marker.getLngLat().lat * Math.PI / 180) / 2 ** map.getZoom()
    marker.setOffset([0, -meters / metersPerPixel * Math.sin(map.getPitch() * Math.PI / 180)])
  }
  const placeLifts = () => { for (const id of lifts.keys()) placeLift(id) }
  map.on('zoom', placeLifts); map.on('pitch', placeLifts)
  const details = showListingDetails ? new Popup({ closeButton: false, closeOnClick: false, offset: 18, className: 'listing-popup' }) : null
  let closeDetailsTimer, boundPopup
  const cancelClose = () => {
    clearTimeout(closeDetailsTimer)
    details?.getElement()?.classList.remove('is-closing')
  }
  const closeDetails = () => {
    clearTimeout(closeDetailsTimer)
    if (!details?.isOpen()) return
    details.getElement()?.classList.add('is-closing')
    closeDetailsTimer = setTimeout(() => details.remove(), 150)
  }
  const showDetails = item => {
    if (!details || !item) return
    cancelClose()
    const card = document.createElement('article'); card.className = 'map-listing-card'
    const title = document.createElement('strong'); title.textContent = item.title
    const meta = document.createElement('span'); meta.textContent = [item.district, item.area, item.size].filter(Boolean).join(' · ')
    const price = document.createElement('b'); price.textContent = `${new Intl.NumberFormat('mn-MN').format(item.price)} ₮ / сар`
    card.append(title, meta, price)
    details.setLngLat(item.location).setDOMContent(card).addTo(map)
    const popup = details.getElement()
    if (popup !== boundPopup) {
      popup.addEventListener('pointerenter', cancelClose)
      popup.addEventListener('pointerleave', () => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) closeDetails() })
      boundPopup = popup
    }
  }
  let picker
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const explore = style === 'protomaps' && !pick && !showListingDetails
  const choices = explore ? new Popup({ className: 'price-choices', offset: 22, closeButton: false, closeOnMove: true }) : null
  let highlighted, selectedId
  const layout = () => { if (explore) layoutPrices(map, markers, selectedId, highlighted) }
  const openGroup = button => {
    if (map.getZoom() < DETAIL_ZOOM) {
      map.easeTo({ center: button.listing.location, zoom: Math.min(DETAIL_ZOOM, map.getZoom() + 2), duration: reduced() ? 0 : 420 })
      return
    }
    const list = document.createElement('div')
    for (const item of button.members) {
      const option = document.createElement('button')
      option.type = 'button'
      option.textContent = `${item.saved ? '♥ ' : ''}${priceFormat.format(item.price)}₮ · ${item.title}`
      option.addEventListener('click', event => {
        event.stopPropagation()
        choices.remove()
        onSelect(item.id)
      })
      list.append(option)
    }
    list.addEventListener('keydown', event => {
      if (event.key === 'Escape') { choices.remove(); button.focus() }
    })
    choices.setLngLat(button.listing.location).setDOMContent(list).addTo(map)
  }
  if (explore) map.on('moveend', layout)
  if (pick) {
    const node = document.createElement('button'); node.type = 'button'; node.className = 'location-pin'; node.textContent = '⌂'; node.setAttribute('aria-label', 'Сонгосон байрны байршил. Чирж өөрчилж болно.')
    picker = new Marker({ element: node, draggable: true }).setLngLat([106.917, 47.918]).addTo(map)
    picker.on('dragend', () => { const p = picker.getLngLat(); onLocation([p.lng, p.lat]) })
    map.on('click', event => { const point = [event.lngLat.lng, event.lngLat.lat]; picker.setLngLat(point); onLocation(point) })
  }
  return {
    map,
    highlight(id) { highlighted = id; layout() },
    update(items, selected, location) {
      if (pick) { if (location) picker.setLngLat(location); return }
      selectedId = selected
      choices?.remove()
      const ids = new Set(items.filter(item => item.location).map(item => item.id))
      for (const [id, marker] of markers) if (!ids.has(id)) { marker.remove(); markers.delete(id); lifts.delete(id) }
      for (const item of items) {
        if (!item.location) continue
        let marker = markers.get(item.id)
        if (!marker) {
          const button = document.createElement('button'); button.type = 'button'; button.className = showListingDetails ? 'home-pin' : 'price-pin'; button.dataset.id = item.id
          if (explore) button.append(document.createElement('span'))
          button.addEventListener('click', event => {
            event.stopPropagation()
            if (button.members?.length > 1) return openGroup(button)
            showDetails(button.listing)
            onSelect(button.dataset.id)
          })
          button.addEventListener('pointerenter', () => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) showDetails(button.listing) })
          button.addEventListener('pointerleave', () => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) closeDetails() })
          button.addEventListener('focus', () => showDetails(button.listing))
          button.addEventListener('blur', closeDetails)
          marker = new Marker({ element: button }).setLngLat(item.location).addTo(map); markers.set(item.id, marker); placeLift(item.id)
        }
        const button = marker.getElement()
        if (button.listing && button.listing.location !== item.location) marker.setLngLat(item.location)
        button.listing = item
        button.setAttribute('aria-pressed', String(selected === item.id))
        if (explore) continue
        button.replaceChildren()
        if (showListingDetails) {
          const home = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
          home.setAttribute('viewBox', '0 0 24 24'); home.setAttribute('aria-hidden', 'true')
          const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path')
          shape.setAttribute('fill', 'currentColor'); shape.setAttribute('fill-rule', 'evenodd')
          shape.setAttribute('d', 'M12 2 1 11h3v10h6v-7h4v7h6V11h3L12 2Zm1 17h-2v-5h2v5Z')
          home.append(shape)
          button.append(home)
        } else {
          button.textContent = `${priceFormat.format(item.price)}₮`
        }
        button.setAttribute('aria-label', `${item.title} — ${item.district}, сарын түрээс ${item.price.toLocaleString('mn-MN')} төгрөг, дэлгэрэнгүй`)
      }
      layout()
    },
    fit(items) {
      const points = items.map(item => item.location).filter(Boolean)
      if (!points.length) return
      map.fitBounds(listingBounds(points), { padding: 65, maxZoom: map.getPitch() ? CITY_ZOOM : 15, pitch: map.getPitch(), bearing: map.getBearing(), duration: reduced() ? 0 : 500 })
    },
    // Барилгатай хамт marker-ийг дээш өргөнө (метр); 0 бол анхны байрлалдаа буцна.
    setLift(id, meters) { if (meters > 0) lifts.set(id, meters); else lifts.delete(id); placeLift(id) },
    resize() { map.resize() },
    dispose() { map.off('moveend', layout); choices?.remove(); clearTimeout(closeDetailsTimer); details?.remove(); markers.forEach(marker => marker.remove()); picker?.remove(); map.remove() },
  }
}
