import test from 'node:test'
import assert from 'node:assert/strict'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import { createServicePois } from '../src/app/features/map/organisms/apartment-map/map-services.js'

test('nearby filters use valid POI layers, zoom on demand and detach on disposal', t => {
  const menu = new EventTarget()
  const counter = {}
  menu.querySelector = () => counter
  menu.querySelectorAll = () => menu.checked ? [menu] : []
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
  assert.ok([...layers.values()].every(layer => layer.layout.visibility === 'none'))
  for (const [index, kind] of ['university', 'bus_stop', 'fitness_centre', 'supermarket'].entries()) {
    menu.value = String(index)
    menu.checked = true
    menu.dispatchEvent(new Event('change'))
    const visible = [...layers.values()].filter(layer => layer.layout.visibility === 'visible')
    assert.equal(visible.length, 1)
    assert.ok(visible[0].filter[2][1].includes(kind))
    assert.deepEqual(map.easeTo.mock.calls[index].arguments[0], { zoom: visible[0].minzoom, duration: 0 })
    menu.checked = false
    menu.dispatchEvent(new Event('change'))
    assert.equal(counter.hidden, true)
    assert.equal(visible[0].layout.visibility, 'none')
  }
  control.dispose()
  assert.equal(layers.size, 0)
  assert.equal(menu.remove.mock.callCount(), 1)
  assert.deepEqual(map.off.mock.calls[0].arguments, map.on.mock.calls[0].arguments)
})
