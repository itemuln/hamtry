import { CITY_LAYER } from './map-style.js'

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

export function listingFootprints(buildings, items, { includeUnlisted = false } = {}) {
  const features = [], seen = new Set()
  for (const building of buildings) {
    if (building.properties.hide_3d === true) continue
    // Нэг MultiPolygon-д хотын олон тусдаа барилга багтдаг тул хэсэг бүрийг шалгана.
    const polygons = building.geometry.type === 'Polygon' ? [building.geometry.coordinates] : building.geometry.type === 'MultiPolygon' ? building.geometry.coordinates : []
    for (const coordinates of polygons) {
      const geometry = { type: 'Polygon', coordinates }
      const ids = items.filter(item => containsLocation(geometry, item.location)).map(item => item.id)
      if (!ids.length && !includeUnlisted) continue
      const geometryKey = JSON.stringify(geometry)
      if (seen.has(geometryKey)) continue
      seen.add(geometryKey)
      // GeoJSON tile-ийн тоон id нь өөр барилгын feature-state-тай холилдохгүй.
      features.push({ type: 'Feature', id: features.length, geometry, properties: {
        listingIds: ids,
        listed: ids.length > 0,
        height: Math.max(6, Number(building.properties.render_height ?? building.properties.height) || 6) + .15,
        base: Math.max(0, Number(building.properties.render_min_height ?? building.properties.min_height) || 0),
      } })
    }
  }
  return { type: 'FeatureCollection', features }
}

export function visibleListingFootprints(map, items) {
  // Зөвхөн дэлгэцэд байгаа зарын цэг дээрх 2D хүрээг шалгана.
  const bounds = map.getBounds()
  const visible = items.filter(item => bounds.contains(item.location))
  const candidates = visible.flatMap(item =>
    map.queryRenderedFeatures(map.project(item.location), { layers: ['buildings'] }))
  return listingFootprints(candidates, visible)
}

// Hover/сонгосон үед барилга газраас дээш "хөөрнө": emphasis 0→1 хооронд өргөлт нэмэгдэнэ (1 ба 2-т хэвээр үлдэнэ).
// Өндөр барилга арай илүү, зартай барилга бүрэн өргөгдөнө; зарагүй барилга 40% өргөгдөж зөөлөн хариу өгнө.
const LIFT = ['*',
  ['min', ['coalesce', ['feature-state', 'emphasis'], 0], 1],
  ['case', ['get', 'listed'], 1, .4],
  ['+', 4, ['*', .08, ['min', ['get', 'height'], 60]]]]

// 13–16 түвшинд суурь болон оройг хамтад нь аажмаар өргөнө.
const rise = property => ['interpolate', ['linear'], ['zoom'], 13, 0, 16, ['+', ['get', property], LIFT]]

// Барилга бүр тусдаа feature тул нэг барилгын hover хөршүүдэд нөлөөлөхгүй.
// onLift(listingId, meters): барилга хөөрөх бүрд зарын marker-ийг хамт өргөхөд ашиглана.
export function createListingBuildings(map, host, onSelect, { tileSource = 'protomaps', sourceLayer = 'buildings', onLift } = {}) {
  const source = 'hamtry-listing-buildings'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover: hover) and (pointer: fine)')
  let items = [], selected, hovered, hoveredBuilding, enabled = false, data = { type: 'FeatureCollection', features: [] }, key = ''
  let refreshFrame = 0, animationFrame = 0, nativeHover
  const values = new Map(), targets = new Map()
  map.addSource(source, { type: 'geojson', data })
  // Шошго, POI дүрс барилгад таглагдахгүйн тулд 3D барилгыг эхний symbol давхаргын ӨМНӨ байрлуулна.
  const firstSymbol = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id
  map.addLayer({ id: source, source, type: 'fill-extrusion', minzoom: 13, paint: {
    'fill-extrusion-color': '#ece9e2',
    'fill-extrusion-height': rise('height'),
    'fill-extrusion-base': rise('base'),
    'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.5, 1],
    'fill-extrusion-vertical-gradient': true,
  } }, firstSymbol)
  const palette = () => {
    const dark = document.documentElement.dataset.appearance === 'dark'
    const shade = dark ? '#7598e3' : '#5b7ad2'
    const hover = dark ? '#b6cbff' : '#2342ad'
    const selectedColor = dark ? '#ffd98a' : '#12236b'
    map.setPaintProperty(source, 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['feature-state', 'emphasis'], 0], 0, shade, 1, hover, 2, selectedColor])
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
    refreshFrame = 0
    if (!enabled || map.isMoving() || map.getZoom() < 13) return
    const next = visibleListingFootprints(map, items)
    const nextKey = JSON.stringify(next)
    if (key === nextKey) return
    for (const feature of data.features)
      for (const id of feature.properties.listingIds) onLift?.(id, 0)
    key = nextKey; data = next
    hoveredBuilding = undefined
    values.clear()
    map.removeFeatureState({ source })
    map.getSource(source).setData(data)
    emphasize()
  }
  const schedule = event => {
    if (!enabled || map.isMoving() || map.getZoom() < 13) return
    if (event?.sourceId && (event.sourceId !== tileSource || !event.isSourceLoaded)) return
    if (!refreshFrame) refreshFrame = requestAnimationFrame(refresh)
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
  const clearNative = () => {
    if (nativeHover != null) map.removeFeatureState({ source: tileSource, sourceLayer, id: nativeHover }, 'hover')
    nativeHover = undefined
  }
  const nativeMove = event => {
    if (!enabled || !hover.matches) return
    const building = event.features?.[0]
    // Нэг id-д хэд хэдэн барилга нийлсэн бол хөршүүдийг хамт тодруулахгүй.
    const id = building?.geometry.type === 'Polygon' ? building.id : undefined
    if (id === nativeHover) return
    clearNative()
    if (id == null) return
    nativeHover = id
    map.setFeatureState({ source: tileSource, sourceLayer, id }, { hover: true })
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
  map.on('mousemove', CITY_LAYER, nativeMove); map.on('mouseleave', CITY_LAYER, clearNative)
  map.on('sourcedata', schedule); map.on('moveend', schedule)
  map.on('mousemove', source, move); map.on('mouseleave', source, leave); map.on('click', source, click)
  host.addEventListener('pointerover', markerHover); host.addEventListener('pointerout', markerLeave)
  host.addEventListener('focusin', markerHover); host.addEventListener('focusout', markerLeave)
  window.addEventListener('hamtry-theme-change', palette)
  reduced.addEventListener('change', emphasize)
  return {
    update(next, id) { items = next; selected = id; if (!items.some(item => item.id === hovered)) hovered = undefined; schedule(); emphasize() },
    setMode(city) {
      clearNative()
      enabled = city
      map.setLayoutProperty(CITY_LAYER, 'visibility', city ? 'visible' : 'none')
      leave()
      map.setLayoutProperty(source, 'visibility', city ? 'visible' : 'none')
      if (city) schedule()
    },
    dispose() {
      cancelAnimationFrame(refreshFrame); cancelAnimationFrame(animationFrame)
      clearNative()
      map.off('mousemove', CITY_LAYER, nativeMove); map.off('mouseleave', CITY_LAYER, clearNative)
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
