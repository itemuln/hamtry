// Улаанбаатарын PMTiles архивын pois.kind утгууд. Буудал, фитнесийн мэдээлэл
// ихэвчлэн 15 дахь түвшнээс эхэлдэг тул сонгоход төвийг өөрчлөхгүй ойртуулна.
const groups = [
  { label: 'Их сургууль', icons: ['campus'], zoom: 14 },
  { label: 'Автобусны буудал', icons: ['bus'], zoom: 15 },
  { label: 'Фитнес', icons: ['gym'], zoom: 15 },
  { label: 'Супермаркет', icons: ['market'], zoom: 14 },
  { label: 'Эмнэлэг, эмийн сан', icons: ['health', 'pharmacy'], zoom: 15 },
  { label: 'Банк, ШТС', icons: ['bank', 'fuel'], zoom: 16 },
]
const icons = {
  campus: { kinds: ['university', 'college'], color: '#7052ab', path: 'M2 9l10-5 10 5-10 5z M6 11v6q6 4 12 0v-6 M22 9v7' },
  bus: { kinds: ['bus_stop', 'bus_station'], color: '#346cb0', path: 'M5 18V6q0-3 3-3h8q3 0 3 3v12H5z M5 12h14 M8 15h1 M15 15h1 M7 18v3 M17 18v3' },
  gym: { kinds: ['fitness_centre', 'fitness_station', 'gym'], color: '#ae5d31', path: 'M2 10v4 M5 7v10 M8 5v14 M8 12h8 M16 5v14 M19 7v10 M22 10v4' },
  market: { kinds: ['supermarket'], color: '#277659', path: 'M2 4h3l3 12h10l3-9H6 M9 20h1 M16 20h1' },
  health: { kinds: ['hospital', 'clinic', 'doctors', 'dentist'], color: '#bc424a', path: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z' },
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

function addMenu(map, toolbar, signal) {
  const menu = document.createElement('details')
  menu.className = 'map-services'
  menu.innerHTML = `<summary aria-label="Ойр орчмын газрууд">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5"/></svg>
    <span>Ойр орчим</span><b hidden></b></summary>
    <div role="group" aria-label="Газрын зураг дээр харуулах">
      ${groups.map(({ label, icons: [key] }, index) => `<label>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key].path}"/></svg>
        ${label}<input type="checkbox" value="${index}">
      </label>`).join('')}
    </div>`
  toolbar.append(menu)
  const counter = menu.querySelector('b')
  menu.addEventListener('change', ({ target }) => {
    const group = groups[target.value]
    for (const key of group.icons) map.setLayoutProperty(id(key), 'visibility', target.checked ? 'visible' : 'none')
    const count = menu.querySelectorAll(':checked').length
    counter.textContent = String(count)
    counter.hidden = !count
    if (target.checked && map.getZoom() < group.zoom) {
      map.easeTo({ zoom: group.zoom, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450 })
    }
  }, { signal })
  const closeOutside = event => {
    if (menu.open && !event.composedPath().includes(menu)) menu.open = false
  }
  document.addEventListener('pointerdown', closeOutside, { signal })
  document.addEventListener('focusin', closeOutside, { signal })
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.stopPropagation()
      menu.open = false
      menu.querySelector('summary').focus()
    }
  }, { signal })
  return menu
}

export function createServicePois(map, { source = 'protomaps', toolbar } = {}) {
  const controller = new AbortController()
  const keys = Object.keys(icons)
  // Гэрэл солиход sprite шинэчлэгддэг тул зөвхөн дутсан дүрсийг дахин зурна.
  const missing = event => {
    const key = keys.find(name => id(name) === event.id)
    if (key && !map.hasImage(event.id)) map.addImage(event.id, badge(icons[key]), { pixelRatio: 2 })
  }
  map.on('styleimagemissing', missing)
  for (const group of groups) {
    for (const key of group.icons) {
      map.addLayer({
        id: id(key), type: 'symbol', source, 'source-layer': 'pois', minzoom: group.zoom,
        filter: ['in', ['get', 'kind'], ['literal', icons[key].kinds]],
        layout: {
          visibility: 'none', 'icon-image': id(key), 'icon-padding': 8, 'icon-pitch-alignment': 'viewport',
          'text-field': ['step', ['zoom'], '', 16, ['coalesce', ['get', 'name:mn'], ['get', 'name'], '']],
          'text-font': ['Noto Sans Medium'], 'text-size': 12, 'text-pitch-alignment': 'viewport',
          'text-anchor': 'top', 'text-offset': [0, 1.1], 'text-max-width': 9, 'text-optional': true,
        },
        paint: { 'text-halo-width': 1.6, 'text-halo-blur': .3 },
      })
    }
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
