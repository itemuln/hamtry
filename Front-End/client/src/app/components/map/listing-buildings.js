// Зарын цэг барилгын гадна хүрээнд багтаж, доторх хоосон талбайд ороогүйг шалгана.
export function containsLocation(geometry, point) {
  const inRing = ring => {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, y] = ring[i], [px, py] = ring[j]
      if ((y > point[1]) !== (py > point[1]) && point[0] < (px - x) * (point[1] - y) / (py - y) + x) inside = !inside
    }
    return inside
  }
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : []
  return polygons.some(([outer, ...holes]) => inRing(outer) && !holes.some(inRing))
}

// Барилгын төвөөс хамгийн ойр зар хүртэлх зайг (метр) ойролцоогоор тооцно.
function nearestListingMeters(geometry, items) {
  const ring = geometry.coordinates[0], n = Math.max(1, ring.length - 1)
  let x = 0, y = 0
  for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1] }
  x /= n; y /= n
  const scale = Math.cos(y * Math.PI / 180)
  let best = Infinity
  for (const item of items) best = Math.min(best, Math.hypot((item.location[0] - x) * scale, item.location[1] - y) * 111320)
  return best
}

// Барилгын хүрээний хөнгөн хурууны хээ: геометрийг бүтнээр нь JSON болгохгүйгээр tile-ийн давхардлыг таних,
// өөрчлөлтийг мэдэхэд хангалттай (цэгийн тоо, эхний цэг, координатын нийлбэр).
function ringKey(ring) {
  let x = 0, y = 0
  for (const point of ring) { x += point[0]; y += point[1] }
  return `${ring.length}:${ring[0][0]},${ring[0][1]}:${x},${y}`
}

// Зар барилгын bbox-д ортол л цэг-олон өнцөгтийн шалгалт хийнэ: олон мянган барилгын ихэнх нь шууд хасагдана.
function ringBounds(ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [x, y] of ring) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y }
  return [minX, minY, maxX, maxY]
}

// Өмнөх features-тэй харьцуулах товч тэмдэгт мөр (setData-г шаардлагагүй дахин дуудахгүйн тулд).
export const footprintsSignature = collection => collection.features.map(({ properties: p }) =>
  `${p.key}|${p.listingIds.join(',')}|${p.closeness.toFixed(2)}|${p.height}|${p.base}`).join(';')

export function listingFootprints(buildings, items, { includeUnlisted = false } = {}) {
  const features = [], seen = new Set()
  for (const building of buildings) {
    if (building.properties.hide_3d === true) continue
    // Нэг MultiPolygon-д хотын олон тусдаа барилга багтдаг тул хэсэг бүрийг шалгана.
    const polygons = building.geometry.type === 'Polygon' ? [building.geometry.coordinates] : building.geometry.type === 'MultiPolygon' ? building.geometry.coordinates : []
    for (const coordinates of polygons) {
      const geometry = { type: 'Polygon', coordinates }
      const geometryKey = ringKey(coordinates[0])
      if (seen.has(geometryKey)) continue
      const [minX, minY, maxX, maxY] = ringBounds(coordinates[0])
      const ids = items.filter(({ location: [x, y] }) => x >= minX && x <= maxX && y >= minY && y <= maxY && containsLocation(geometry, [x, y])).map(item => item.id)
      if (!ids.length && !includeUnlisted) continue
      seen.add(geometryKey)
      // GeoJSON tile-ийн тоон id нь өөр барилгын feature-state-тай холилдохгүй.
      features.push({ type: 'Feature', id: features.length, geometry, properties: {
        key: geometryKey,
        listingIds: ids,
        listed: ids.length > 0,
        // 1 = зартай барилга, зар хол байх тусам 0 руу буурна (500м-т бүрэн цайрна).
        closeness: ids.length ? 1 : Math.max(0, 1 - nearestListingMeters(geometry, items) / 500),
        height: Math.max(6, Number(building.properties.render_height ?? building.properties.height) || 6) + .15,
        base: Math.max(0, Number(building.properties.render_min_height ?? building.properties.min_height) || 0),
      } })
    }
  }
  return { type: 'FeatureCollection', features }
}

// Hover/сонгосон үед барилга газраас дээш "хөөрнө": emphasis 0→1 хооронд өргөлт нэмэгдэнэ (1 ба 2-т хэвээр үлдэнэ).
// Өндөр барилга арай илүү, зартай барилга бүрэн өргөгдөнө; зарагүй барилга 40% өргөгдөж зөөлөн хариу өгнө.
// 3D давхарга энэ zoom-оос доош зурагддаггүй тул үүнээс холоос барилгын өгөгдлийг боловсруулах нь дэмий.
export const BUILDINGS_MIN_ZOOM = 14

const LIFT = ['*',
  ['min', ['coalesce', ['feature-state', 'emphasis'], 0], 1],
  ['case', ['get', 'listed'], 1, .4],
  ['+', 4, ['*', .08, ['min', ['get', 'height'], 60]]]]

// Барилга бүр тусдаа feature тул нэг барилгын hover хөршүүдэд нөлөөлөхгүй.
// onLift(listingId, meters): барилга хөөрөх бүрд зарын marker-ийг хамт өргөхөд ашиглана.
export function createListingBuildings(map, host, onSelect, { tileSource = 'protomaps', sourceLayer = 'buildings', onLift } = {}) {
  const source = 'hamtry-listing-buildings'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover: hover) and (pointer: fine)')
  let items = [], selected, hovered, hoveredBuilding, enabled = true, data = { type: 'FeatureCollection', features: [] }, key = ''
  let refreshTimer = 0, animationFrame = 0
  const values = new Map(), targets = new Map()
  map.addSource(source, { type: 'geojson', data })
  // Шошго, POI дүрс барилгад таглагдахгүйн тулд 3D барилгыг эхний symbol давхаргын ӨМНӨ байрлуулна.
  const firstSymbol = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id
  map.addLayer({ id: source, source, type: 'fill-extrusion', minzoom: BUILDINGS_MIN_ZOOM, paint: {
    'fill-extrusion-color': '#ece9e2',
    'fill-extrusion-height': ['+', ['get', 'height'], LIFT],
    'fill-extrusion-base': ['+', ['get', 'base'], LIFT],
    'fill-extrusion-opacity': 1,
    'fill-extrusion-vertical-gradient': true,
  } }, firstSymbol)
  const palette = () => {
    const style = getComputedStyle(host.host)
    const ground = style.getPropertyValue('--surface-base').trim()
    const dark = document.documentElement.dataset.appearance === 'dark'
    // Нэг өнгөний систем: зарагүй барилга өндрөөрөө бага зэрэг ялгарсан саарал; зартай барилга нэг цэнхэр accent.
    // Зарт ойртох тусам саарал → цайвар цэнхэр → accent рүү зөөлөн шилжинэ.
    const far = ['interpolate', ['linear'], ['coalesce', ['get', 'height'], 6],
      ...(dark ? [6, '#27346a', 40, '#31417d', 120, '#40529a'] : [6, '#ece9e2', 40, '#e3e0d8', 120, '#d9d6cd'])]
    const shade = ['interpolate', ['linear'], ['coalesce', ['get', 'closeness'], 0], 0, far,
      ...(dark ? [.6, '#3a5cc2', 1, '#6f95ff'] : [.6, '#d4def5', 1, '#3f62d8'])]
    const hover = dark ? '#b6cbff' : '#2342ad'
    const selectedColor = dark ? '#ffd98a' : '#12236b'
    map.setPaintProperty(source, 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['feature-state', 'emphasis'], 0], 0, shade, 1, hover, 2, selectedColor])
    for (const layer of map.getStyle().layers) {
      if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', ground)
    }
  }
  palette()
  const paint = () => {
    cancelAnimationFrame(animationFrame)
    animationFrame = 0
    const changes = [...targets].filter(([id, target]) => (values.get(id) || 0) !== target)
    if (!changes.length) return
    const starts = new Map(values), start = performance.now()
    const frame = now => {
      const raw = reduced.matches ? 1 : Math.min(1, (now - start) / 380)
      // Өнгө ба өргөлт 380ms-д ease-out хөдөлгөөнөөр шилжинэ; давтан hover өмнөх утгаас үргэлжилнэ.
      const progress = 1 - (1 - raw) ** 3
      for (const [id, target] of changes) {
        const value = (starts.get(id) || 0) + (target - (starts.get(id) || 0)) * progress
        values.set(id, value)
        map.setFeatureState({ source, id }, { emphasis: value })
        const feature = data.features[id]
        // Paint-ийн LIFT илэрхийлэлтэй ижил томьёо (метрээр).
        if (feature && onLift) {
          const meters = Math.min(value, 1) * (feature.properties.listed ? 1 : .4) * (4 + .08 * Math.min(feature.properties.height, 60))
          for (const listingId of feature.properties.listingIds) onLift(listingId, meters)
        }
      }
      animationFrame = raw < 1 ? requestAnimationFrame(frame) : 0
    }
    frame(start)
  }
  const emphasize = () => {
    targets.clear()
    // 0 = энгийн, 1 = hover (гүн цэнхэр), 2 = сонгосон (хамгийн гүн / тод).
    for (const feature of data.features) {
      const ids = feature.properties.listingIds
      targets.set(feature.id, selected && ids.includes(selected) ? 2 : feature.id === hoveredBuilding || ids.includes(hovered) ? 1 : 0)
    }
    paint()
  }
  const refresh = () => {
    refreshTimer = 0
    // Холдсон үед барилга харагдахгүй: tile-ийн бүх барилгыг main thread дээр боловсруулахгүй. Ойртмогц moveend дахин дуудна.
    if (map.getZoom() < BUILDINGS_MIN_ZOOM) return
    const next = listingFootprints(map.querySourceFeatures(tileSource, { sourceLayer }), items, { includeUnlisted: true })
    const nextKey = footprintsSignature(next)
    if (key === nextKey) return
    key = nextKey; data = next
    hoveredBuilding = undefined
    values.clear()
    map.removeFeatureState({ source })
    map.getSource(source).setData(data)
    emphasize()
  }
  const schedule = event => {
    if (event?.sourceId && event.sourceId !== tileSource) return
    // tile ачаалах үед sourcedata олон удаа гарна: сүүлчийн үйл явдлаас хойш 150ms дараа нэг л удаа боловсруулна.
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(refresh, 150)
  }
  const setHovered = id => {
    if (hovered === id && hoveredBuilding === undefined) return
    hovered = id
    hoveredBuilding = undefined
    emphasize()
  }
  const move = event => {
    if (!hover.matches || !enabled) return
    const feature = event.features?.[0]
    const entry = data.features.find(item => item.id === feature?.id)
    if (hoveredBuilding !== entry?.id || hovered !== undefined) {
      hoveredBuilding = entry?.id
      hovered = undefined
      emphasize()
    }
    map.getCanvas().style.cursor = entry?.properties.listingIds.length ? 'pointer' : ''
  }
  const leave = () => { setHovered(undefined); map.getCanvas().style.cursor = '' }
  const click = event => {
    const entry = data.features.find(item => item.id === event.features?.[0]?.id)
    if (enabled && entry?.properties.listingIds.length) onSelect(entry.properties.listingIds.includes(selected) ? selected : entry.properties.listingIds[0])
  }
  const markerHover = event => {
    if (event.type === 'pointerover' && !hover.matches) return
    const id = event.target.closest?.('[data-id]')?.dataset.id
    if (id) setHovered(id)
  }
  const markerLeave = event => {
    if (!event.relatedTarget?.closest?.('[data-id]')) leave()
  }
  map.on('sourcedata', schedule); map.on('moveend', schedule)
  map.on('mousemove', source, move); map.on('mouseleave', source, leave); map.on('click', source, click)
  host.addEventListener('pointerover', markerHover); host.addEventListener('pointerout', markerLeave)
  host.addEventListener('focusin', markerHover); host.addEventListener('focusout', markerLeave)
  window.addEventListener('hamtry-theme-change', palette)
  reduced.addEventListener('change', emphasize)
  return {
    update(next, id) { items = next; selected = id; if (!items.some(item => item.id === hovered)) hovered = undefined; schedule(); emphasize() },
    setMode(city) { enabled = city; leave(); map.setLayoutProperty(source, 'visibility', city ? 'visible' : 'none') },
    dispose() {
      clearTimeout(refreshTimer); cancelAnimationFrame(animationFrame)
      map.off('sourcedata', schedule); map.off('moveend', schedule)
      map.off('mousemove', source, move); map.off('mouseleave', source, leave); map.off('click', source, click)
      host.removeEventListener('pointerover', markerHover); host.removeEventListener('pointerout', markerLeave)
      host.removeEventListener('focusin', markerHover); host.removeEventListener('focusout', markerLeave)
      window.removeEventListener('hamtry-theme-change', palette); reduced.removeEventListener('change', emphasize)
      map.getCanvas().style.cursor = ''
      map.removeLayer(source); map.removeSource(source)
    },
  }
}
