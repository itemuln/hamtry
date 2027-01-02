import test from 'node:test'
import assert from 'node:assert/strict'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import { createServicePois } from '../src/app/features/map/organisms/apartment-map/map-services.js'

test('nearby filters use valid POI layers, zoom on demand and detach on disposal', t => {
  const menu = new EventTarget()
  const counter = {}
  const inputs = ['campus', 'bus', 'gym', 'market', 'health', 'pharmacy', 'bank', 'fuel', 'cafe', 'park', 'school', 'food']
    .map(value => ({ value, checked: false }))
  menu.setAttribute = t.mock.fn()
  menu.querySelector = () => counter
  menu.querySelectorAll = () => inputs
  menu.remove = t.mock.fn()
  globalThis.document = Object.assign(new EventTarget(), {
    createElement: () => menu, documentElement: { dataset: {} },
  })
  globalThis.window = new EventTarget()
  globalThis.matchMedia = () => ({ matches: true })
  t.after(() => {
    delete globalThis.document
    delete globalThis.window
    delete globalThis.matchMedia
  })

  const layers = new Map()
  const map = {
    on: t.mock.fn(), off: t.mock.fn(), hasImage: () => false,
    addLayer: layer => layers.set(layer.id, layer),
    getLayer: id => layers.get(id),
    removeLayer: id => layers.delete(id),
    setLayoutProperty: (id, key, value) => { layers.get(id).layout[key] = value },
    setPaintProperty: (id, key, value) => { layers.get(id).paint[key] = value },
    getZoom: () => 12, easeTo: t.mock.fn(),
  }
  const control = createServicePois(map, { toolbar: { append: t.mock.fn() } })
  const errors = validateStyleMin({
    version: 8, glyphs: 'https://example.org/{fontstack}/{range}.pbf',
    sources: { protomaps: { type: 'vector', url: 'https://example.org/tiles' } },
    layers: [...layers.values()],
  })
  assert.deepEqual(errors.map(error => error.message), [])
  const visibleKeys = () => [...layers.values()].filter(layer => layer.layout.visibility === 'visible')
    .map(layer => layer.id.slice('hamtry-poi-'.length)).sort()
  const defaults = ['bus', 'health', 'market', 'pharmacy']
  assert.deepEqual(visibleKeys(), defaults)
  assert.equal(map.easeTo.mock.callCount(), 0)
  assert.equal(counter.textContent, '4')
  assert.deepEqual(inputs.filter(i => i.checked).map(i => i.value).sort(), defaults)
  menu.closest = () => menu
  menu.dispatchEvent(new Event('click'))
  assert.deepEqual(visibleKeys(), [])
  for (const [index, kind] of ['university', 'bus_stop', 'fitness_centre', 'supermarket', 'hospital', 'pharmacy', 'bank', 'fuel', 'cafe', 'park', 'school', 'restaurant'].entries()) {
    inputs[index].checked = true
    menu.dispatchEvent(new Event('change'))
    assert.deepEqual(visibleKeys(), [inputs[index].value])
    const layer = layers.get('hamtry-poi-' + inputs[index].value)
    assert.ok(layer.filter[2][1].includes(kind))
    assert.deepEqual(map.easeTo.mock.calls[index].arguments[0], { zoom: layer.minzoom, duration: 0 })
    inputs[index].checked = false
    menu.dispatchEvent(new Event('change'))
    assert.equal(counter.hidden, true)
    assert.equal(layer.layout.visibility, 'none')
  }
  assert.doesNotMatch(menu.innerHTML, /үргэлж харагдана|Өдөр тутам|Оюутан|Газрын нэр харуулах|Газрын зурагт харах/)
  assert.ok([...layers.values()].every(layer => layer.layout['text-field'][0] === 'coalesce'))
  control.dispose()
  assert.equal(layers.size, 0)
  assert.equal(menu.remove.mock.callCount(), 1)
  assert.deepEqual(map.off.mock.calls[0].arguments, map.on.mock.calls[0].arguments)
})

test('map controls use existing catalog conditions without changing the home query', async () => {
  const { readRoomFilters, roomFilters } = await import('../src/app/features/map/organisms/apartment-map/map-filters.js')
  const { catalogQuery, initialFilters } = await import('../src/app/features/search/model.js')
  assert.match(roomFilters, /type="range"/)
  assert.match(roomFilters, /district-illustration/)
  assert.match(roomFilters, /dialog data-panel="conditions"/)
  assert.doesNotMatch(roomFilters, /Газрын зурагт харах|Цэвэрч|Гэрээс ажилладаг|<select/)
  const data = new FormData()
  data.set('district', 'Баянгол')
  data.set('maxPrice', '700000')
  data.append('condition', 'Wi-Fi')
  data.append('condition', 'Тавилгатай')
  const query = new URLSearchParams(catalogQuery({ page: 'map' }, readRoomFilters(data), 'rooms'))
  assert.equal(query.get('conditions'), 'furnished,wifi')
  assert.equal(query.get('district'), 'Баянгол')
  assert.equal(query.get('maxPrice'), '700000')
  data.set('maxPrice', '5050000')
  assert.equal(readRoomFilters(data).maxPrice, 0)
  assert.deepEqual(readRoomFilters(new FormData()), initialFilters)
})
