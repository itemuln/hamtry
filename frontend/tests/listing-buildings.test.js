import test from 'node:test'
import assert from 'node:assert/strict'
import { containsLocation, listingFootprints, visibleListingFootprints } from '../src/app/features/map/organisms/apartment-map/listing-buildings.js'

import { baseLayers, CITY_LAYER, UB_BOUNDS } from '../src/app/features/map/organisms/apartment-map/map-style.js'

const outer = [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]]
const hole = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]
const geometry = { type: 'Polygon', coordinates: [outer, hole] }

test('Building matching excludes courtyards and nearby unrelated properties', () => {
  assert.equal(containsLocation(geometry, [3, 3]), true)
  assert.equal(containsLocation(geometry, [1.5, 1.5]), false)
  assert.equal(containsLocation(geometry, [4.01, 3]), false)
  assert.equal(containsLocation({ type: 'MultiPolygon', coordinates: [[outer, hole]] }, [3, 3]), true)
})

test('Tile duplicates share one footprint, multiple listings remain selectable and filters clear it', () => {
  const building = { geometry, properties: { render_height: 25, render_min_height: 3 } }
  const items = [{ id: 'a', location: [3, 3] }, { id: 'b', location: [3.5, 3] }, { id: 'outside', location: [5, 5] }]
  const result = listingFootprints([building, building], items)
  assert.equal(result.features.length, 1)
  assert.equal(result.features[0].id, 0)
  assert.deepEqual(result.features[0].properties.listingIds, ['a', 'b'])
  assert.equal(result.features[0].properties.height, 25.15)
  assert.equal(result.features[0].properties.base, 3)
  assert.equal(listingFootprints([building], []).features.length, 0)
  assert.equal(listingFootprints([{ ...building, properties: { hide_3d: true } }], items).features.length, 0)
})

test('Merged vector MultiPolygons highlight only the building containing a listing', () => {
  const other = outer.map(([x, y]) => [x + 10, y + 10])
  const building = { geometry: { type: 'MultiPolygon', coordinates: [[outer], [other]] }, properties: {} }
  const result = listingFootprints([building], [{ id: 'a', location: [3, 3] }])
  assert.equal(result.features.length, 1)
  assert.deepEqual(result.features[0].geometry, { type: 'Polygon', coordinates: [outer] })
  assert.equal(containsLocation(result.features[0].geometry, [13, 13]), false)
  const all = listingFootprints([building, building], [{ id: 'a', location: [3, 3] }], { includeUnlisted: true })
  assert.equal(all.features.length, 2)
  assert.deepEqual(all.features.map(feature => feature.id), [0, 1])
  assert.deepEqual(all.features.map(feature => feature.properties.listed), [true, false])
  assert.deepEqual(all.features[1].properties.listingIds, [])
  assert.equal(listingFootprints([building], [], { includeUnlisted: true }).features.length, 2)
})


test('UB geometry uses native vector tiles even with no listings and no sprite sheet', () => {
  assert.deepEqual(UB_BOUNDS, [106.70, 47.75, 107.15, 48.05])
  for (const mode of ['light', 'dark']) {
    const layers = baseLayers(mode)
    const city = layers.find(layer => layer.id === CITY_LAYER)
    assert.equal(city.source, 'protomaps')
    assert.equal(city['source-layer'], 'buildings')
    assert.equal(city.type, 'fill-extrusion')
    assert.equal(city.layout.visibility, 'none')
    assert.ok(layers.indexOf(city) < layers.findIndex(layer => layer.type === 'symbol'))
    assert.ok(layers.some(layer => layer.id === 'ub-landmarks'))
    assert.ok(!layers.some(layer => layer.layout?.['icon-image']))
  }
})

test('3D overlay only looks up visible rooms and ignores unrelated buildings', () => {
  let queries = 0
  const map = {
    getBounds: () => ({ contains: ([x]) => x < 5 }),
    project: point => point,
    queryRenderedFeatures(point, options) {
      queries++
      assert.deepEqual(point, [3, 3])
      assert.deepEqual(options.layers, ['buildings'])
      return [{ geometry, properties: {} }]
    },
  }
  const items = [{ id: 'inside', location: [3, 3] }, { id: 'far', location: [10, 10] }]
  assert.equal(visibleListingFootprints(map, []).features.length, 0)
  assert.deepEqual(visibleListingFootprints(map, items).features[0].properties.listingIds, ['inside'])
  assert.equal(queries, 1)
})
