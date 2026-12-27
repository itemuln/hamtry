import test from 'node:test'
import assert from 'node:assert/strict'
import { optionalMapError, hasUsableBase } from '../src/app/features/map/organisms/immersive-explore/map-health.js'
import { streetViewUrl, streetViewEmbedUrl } from '../src/app/shared/geo/location.js'

test('a failed optional label resource is distinct from a tile failure', () => {
  assert.equal(optionalMapError({ error: new Error('Failed to load glyph range') }), true)
  assert.equal(optionalMapError({ error: new Error('Failed to load sprite') }), true)
  assert.equal(optionalMapError({ sourceId: 'protomaps', error: new Error('Failed to fetch tile') }), false)
  assert.equal(optionalMapError({ sourceId: 'hamtry-satellite', error: new Error('Network error') }), false)
})

test('the vector basemap is usable when decoded features remain available', () => {
  assert.equal(hasUsableBase(null), false)
  assert.equal(hasUsableBase({ getSource: () => null }), false)
  const source = { getSource: () => ({}), querySourceFeatures: (_, opts) => opts.sourceLayer === 'roads' ? [{}] : [] }
  assert.equal(hasUsableBase(source), true)
  assert.equal(hasUsableBase({ ...source, querySourceFeatures: () => [] }), false)
  assert.equal(hasUsableBase({ ...source, querySourceFeatures: () => { throw Error('not ready') } }), false)
})

test('surroundings opens a public room coordinate in Google Street View', () => {
  const url = new URL(streetViewUrl([106.917, 47.918]))
  assert.equal(url.origin, 'https://www.google.com')
  assert.equal(url.searchParams.get('map_action'), 'pano')
  assert.equal(url.searchParams.get('viewpoint'), '47.918,106.917')
  assert.equal(streetViewUrl(null), null)
  assert.equal(streetViewUrl([200, 95]), null)
})

test('embedded panorama uses a configured browser key and valid coordinates', () => {
  const url = new URL(streetViewEmbedUrl([106.917, 47.918], 'test-key'))
  assert.equal(url.origin, 'https://www.google.com')
  assert.equal(url.pathname, '/maps/embed/v1/streetview')
  assert.equal(url.searchParams.get('location'), '47.918,106.917')
  assert.equal(url.searchParams.get('key'), 'test-key')
  assert.equal(streetViewEmbedUrl([106.917, 47.918], ''), null)
  assert.equal(streetViewEmbedUrl([106.917, 47.918], undefined), null)
  assert.equal(streetViewEmbedUrl([200, 95], 'test-key'), null)
})
