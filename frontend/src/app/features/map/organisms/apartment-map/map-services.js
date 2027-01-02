// Улаанбаатарын PMTiles архивын pois.kind утгууд. Буудал, фитнесийн мэдээлэл
// ихэвчлэн 15 дахь түвшнээс эхэлдэг тул сонгоход төвийг өөрчлөхгүй ойртуулна.
const groups = [
  ['campus', 'Их сургууль', 14], ['bus', 'Автобус', 15],
  ['gym', 'Фитнес', 15], ['market', 'Супермаркет', 14],
  ['health', 'Эмнэлэг', 13], ['pharmacy', 'Эмийн сан', 15],
  ['bank', 'Банк', 15], ['fuel', 'ШТС', 15],
  ['cafe', 'Кафе', 15], ['park', 'Цэцэрлэгт хүрээлэн', 14],
  ['school', 'Сургууль', 15], ['food', 'Хоолны газар', 15],
]
const alwaysVisible = new Set(['health', 'pharmacy', 'market', 'bus'])
const optionalGroups = groups.filter(([key]) => !alwaysVisible.has(key))
const storageKey = 'hamtry-map-places-v1'
const icons = {
  cafe: { kinds: ['cafe'], color: '#96623d', path: 'M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 1 1 0 6h-2 M7 3v2 M12 3v2' },
  park: { kinds: ['park', 'garden'], color: '#278052', path: 'M12 2 5 11h3l-5 6h18l-5-6h3z M12 17v5' },
  school: { kinds: ['school'], color: '#7660b0', path: 'M3 21V9l9-6 9 6v12z M10 21v-7h4v7 M12 8v2' },
  food: { kinds: ['restaurant', 'fast_food'], color: '#b05b31', path: 'M4 3v6q4 4 8 0V3 M8 3v18 M19 3q-5 3-4 10h4V3v18' },
  campus: { kinds: ['university', 'college'], color: '#7052ab', path: 'M2 9l10-5 10 5-10 5z M6 11v6q6 4 12 0v-6 M22 9v7' },
  bus: { kinds: ['bus_stop', 'bus_station'], color: '#346cb0', path: 'M5 18V6q0-3 3-3h8q3 0 3 3v12H5z M5 12h14 M8 15h1 M15 15h1 M7 18v3 M17 18v3' },
  gym: { kinds: ['fitness_centre', 'fitness_station', 'gym'], color: '#ae5d31', path: 'M2 10v4 M5 7v10 M8 5v14 M8 12h8 M16 5v14 M19 7v10 M22 10v4' },
  market: { kinds: ['supermarket'], color: '#277659', path: 'M2 4h3l3 12h10l3-9H6 M9 20h1 M16 20h1' },
  health: { kinds: ['hospital', 'clinic'], color: '#bc424a', path: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z' },
  pharmacy: { kinds: ['pharmacy'], color: '#277659', path: 'M12 4v16 M4 12h16' },
  bank: { kinds: ['bank'], color: '#346cb0', path: 'M2 9l10-6 10 6z M6 12v6 M12 12v6 M18 12v6 M3 21h18' },
  fuel: { kinds: ['fuel'], color: '#ae5d31', path: 'M4 21V4h10v17 M4 11h10 M2 21h14 M14 12h2q2 0 2 2v2a2 2 0 0 0 4 0V8l-4-4' },
}
const id = key => `hamtry-poi-${key}`

// Цэс болон зураг дээр нэг ижил вектор дүрс ашиглана.
function badge({ color, path }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 48
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(24, 24, 21, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.translate(10, 10)
  ctx.scale(28 / 24, 28 / 24)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = 2.2
  ctx.stroke(new Path2D(path))
  return ctx.getImageData(0, 0, 48, 48)
}

const placeName = ['coalesce', ['get', 'name:mn'], ['get', 'name'], '']

function addMenu(map, toolbar, signal) {
  const menu = document.createElement('details')
  menu.className = 'map-menu map-services'
  menu.setAttribute('name', 'map-panels')
  menu.innerHTML = `<summary aria-label="Ойр орчмын газрууд">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5"/></svg>
    <span>Ойр орчим</span><b hidden></b></summary>
    <div class="map-panel">
      <div class="panel-heading"><strong>Ойр орчим</strong><button type="button" data-set="clear">Цэвэрлэх</button></div>
      <small>Эмнэлэг, эмийн сан, супермаркет, автобусны буудал үргэлж харагдана.</small>
      <div class="map-options" role="group" aria-label="Харуулах газрууд">
      ${optionalGroups.map(([key, label]) => `<label style="--place:${icons[key].color}">
        <input type="checkbox" value="${key}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key].path}"/></svg>
        ${label}</label>`).join('')}</div>
    </div>`
  toolbar.append(menu)
  const counter = menu.querySelector('b')
  const checkboxes = [...menu.querySelectorAll('.map-options input')]
  let previous = new Set()
  function apply(zoom = true) {
    const selected = new Set(checkboxes.filter(input => input.checked).map(input => input.value))
    let target = 0
    for (const [key, , min] of optionalGroups) {
      const active = selected.has(key)
      if (active !== previous.has(key)) {
        map.setLayoutProperty(id(key), 'visibility', active ? 'visible' : 'none')
        if (active) target = Math.max(target, min)
      }
    }
    previous = selected
    counter.textContent = String(selected.size)
    counter.hidden = !selected.size
    if (zoom && target > map.getZoom()) {
      map.easeTo({ zoom: target, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450 })
    }
    try { localStorage.setItem(storageKey, JSON.stringify({ places: [...selected] })) } catch { /* Хадгалах эрхгүй үед энэ цонхонд ажиллана. */ }
  }
  const choose = keys => {
    for (const input of checkboxes) input.checked = keys.includes(input.value)
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(saved?.places)) {
      choose(saved.places)
    }
  } catch { /* Хуучин тохиргоо уншигдахгүй бол анхны төлөв. */ }
  apply(false)
  menu.addEventListener('change', () => apply(), { signal })
  menu.addEventListener('click', event => {
    if (!event.target.closest('[data-set="clear"]')) return
    choose([])
    apply()
  }, { signal })
  return menu
}

export function createServicePois(map, { source = 'protomaps', toolbar } = {}) {
  const controller = new AbortController()
  const keys = Object.keys(icons)
  // Идэвхжүүлсэн ангиллын дүрсийг хэрэгтэй үед нь зурна.
  const missing = event => {
    const key = keys.find(name => id(name) === event.id)
    if (key && !map.hasImage(event.id)) map.addImage(event.id, badge(icons[key]), { pixelRatio: 2 })
  }
  map.on('styleimagemissing', missing)
  for (const [key, , minzoom] of groups) {
    map.addLayer({
      id: id(key), type: 'symbol', source, 'source-layer': 'pois', minzoom,
      filter: ['in', ['get', 'kind'], ['literal', icons[key].kinds]],
      layout: {
        visibility: alwaysVisible.has(key) ? 'visible' : 'none', 'icon-image': id(key), 'icon-padding': 8, 'icon-pitch-alignment': 'viewport',
        'text-field': placeName,
        'text-font': ['Noto Sans Medium'], 'text-size': 12, 'text-pitch-alignment': 'viewport',
        'text-anchor': 'top', 'text-offset': [0, 1.1], 'text-max-width': 9, 'text-optional': true,
      },
      paint: { 'text-halo-width': 1.6, 'text-halo-blur': .3 },
    })
  }
  const theme = () => {
    const dark = document.documentElement.dataset.appearance === 'dark'
    for (const key of keys) {
      map.setPaintProperty(id(key), 'text-color', dark ? '#f6f3ec' : '#35322f')
      map.setPaintProperty(id(key), 'text-halo-color', dark ? '#101831' : '#ffffff')
    }
  }
  theme()
  window.addEventListener('hamtry-theme-change', theme, { signal: controller.signal })
  const menu = addMenu(map, toolbar, controller.signal)
  return {
    dispose() {
      controller.abort()
      menu.remove()
      map.off('styleimagemissing', missing)
      for (const key of keys) {
        if (map.getLayer(id(key))) map.removeLayer(id(key))
        if (map.hasImage(id(key))) map.removeImage(id(key))
      }
    },
  }
}
