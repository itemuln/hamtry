import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarGrid, findListings, initialFilters, overdueMeetingMessage, parseDemo, readRoute, validLocation } from '../src/app/state/model.js'
test('meeting message warns only when unanswered for over seven days', () => {
  const now = Date.UTC(2026, 10, 11)
  const sentAt = now - 7 * 86400000
  const meetings = [{ person: 'nomin' }]
  assert.equal(overdueMeetingMessage({ person: 'nomin', sentAt }, meetings, now), false)
  assert.equal(overdueMeetingMessage({ person: 'nomin', sentAt: sentAt - 1 }, meetings, now), true)
  assert.equal(overdueMeetingMessage({ person: 'nomin', sentAt: sentAt - 1, repliedAt: now }, meetings, now), false)
  assert.equal(overdueMeetingMessage({ person: 'anu', sentAt: sentAt - 1 }, meetings, now), false)
  assert.equal(overdueMeetingMessage({ person: 'nomin' }, meetings, now), false)
})

test('published WebP covers survive reload while external URLs are excluded', () => {
  const listing = { id: 'local-webp', title: 'Өрөө', district: 'Хан-Уул', price: 800000, description: 'Зурагтай' }
  const restore = cover => parseDemo({ version: 1, published: [{ ...listing, cover }] }).published[0].cover
  assert.equal(restore('data:image/webp;base64,YQ=='), 'data:image/webp;base64,YQ==')
  assert.equal(restore('https://example.test/photo.webp'), '')
  assert.equal(restore('data:image/webp;base64,' + 'A'.repeat(400001)), '')
})
test('calendar starts on Monday and handles short months', () => {
  assert.deepEqual(calendarGrid(2026, 9).slice(0, 5), [null, null, null, 1, 2])
  assert.equal(calendarGrid(2028, 1).at(-1), 29)
})
const fixtures = [
  { id: 'r1', kind: 'rooms', title: 'Гэрэлтэй өрөө', district: 'Хан-Уул', area: '120 мянгат', price: 700000, traits: ['Амьтан зөвшөөрнө'], pets: true },
  { id: 'r2', kind: 'rooms', title: 'Тайван өрөө', district: 'Сүхбаатар', area: '11-р хороолол', price: 950000, traits: ['Тавилгатай'], pets: false },
  { id: 'p1', kind: 'roommates', title: 'Номин', district: 'Хан-Уул', area: '120 мянгат', price: 600000, traits: ['Цэвэрч'], pets: false },
]
test('search combines kind, district, budget, pets and all query words', () => {
  const filter = { district: 'Хан-Уул', maxPrice: 700000, query: ' ГЭРЭЛТЭЙ   амьтан ', pets: true }
  assert.deepEqual(findListings(fixtures, filter, 'rooms').map(item => item.id), ['r1'])
  assert.equal(findListings(fixtures, { ...filter, maxPrice: 699999 }, 'rooms').length, 0)
  assert.equal(findListings(fixtures, { ...filter, query: 'Гэрэлтэй үгүй' }, 'rooms').length, 0)
})
test('saved results include both listing types and empty saved means no results', () => {
  assert.deepEqual(findListings(fixtures, initialFilters, null, ['r2', 'p1']).map(item => item.id), ['r2', 'p1'])
  assert.deepEqual(findListings(fixtures, initialFilters, null, []), [])
  assert.equal(findListings(fixtures, initialFilters, 'roommates').length, 1)
})
test('hash routes resolve detail, product pages and unknown routes', () => {
  assert.deepEqual(readRoute('#listing/room-2'), { page: 'detail', id: 'room-2' })
  for (const page of ['map', 'list', 'rooms', 'roommates', 'saved', 'chat', 'dashboard']) assert.deepEqual(readRoute(`#/${page}`), { page })
  for (const hash of ['', '#', '#home', '#/home', '#unknown']) assert.deepEqual(readRoute(hash), { page: 'rooms' })
})
test('map coordinates reject strings, incomplete points and out-of-range locations', () => {
  assert.equal(validLocation([106.917, 47.918]), true)
  assert.equal(validLocation([0, 0]), true)
  for (const point of [null, [], [1], [1, 2, 3], ['106', 47], [NaN, 47], [Infinity, 47], [181, 47], [106, 86]]) assert.equal(validLocation(point), false)
})
test('photo metadata restore strips external URLs and bounds rooms and photos', () => {
  const item = { id: 'local-test', title: 'Байр', district: 'Хан-Уул', price: 800000, description: 'Өрөө', location: [106.91, 47.91], cover: 'data:image/svg+xml,<svg/>', rooms: Array.from({ length: 8 }, (_, index) => ({ id: `room-${index}`, name: 'Зочны өрөө', photos: Array.from({ length: 4 }, (_, photo) => ({ id: `photo-${index}-${photo}`, caption: 'З'.repeat(200), src: 'https://untrusted.example/p.jpg', blob: 'bad' })) })) }
  const restored = parseDemo({ version: 1, published: [item] }).published[0]
  assert.deepEqual(restored.location, item.location)
  assert.equal(restored.cover, '')
  assert.equal(restored.rooms.length, 3)
  assert.equal(restored.rooms.flatMap(room => room.photos).length, 12)
  assert.deepEqual(Object.keys(restored.rooms[0].photos[0]), ['id', 'caption'])
  assert.equal(restored.rooms[0].photos[0].caption.length, 120)
  assert.equal(parseDemo({ version: 1, published: [{ ...item, location: [200, 100], cover: 'data:image/jpeg;base64,YQ==' }] }).published[0].location, null)
})
test('local demo restore rejects malformed records and bounds user content', () => {
  const valid = { id: 'local-1', title: 'А'.repeat(200), district: 'Хан-Уул', price: 880000, description: 'Ө'.repeat(2000), image: 'untrusted-image', kind: 'admin' }
  const restored = parseDemo({ version: 1, role: 'admin', saved: ['r1', null, 'r1', 2], published: [null, {}, { ...valid, price: -1 }, { ...valid, id: 'server-1' }, valid] })
  assert.equal(restored.role, 'seeker')
  assert.deepEqual(restored.saved, ['r1'])
  assert.equal(restored.published.length, 1)
  assert.equal(restored.published[0].title.length, 100)
  assert.equal(restored.published[0].description.length, 1500)
  assert.equal(restored.published[0].image, undefined)
  assert.equal(restored.published[0].kind, undefined)
  assert.deepEqual(parseDemo({ version: 2, saved: ['r1'] }), { role: 'seeker', saved: [], published: [] })
})

test('condition checkboxes require every selected condition with budget for both kinds', () => {
  const samples = [
    { ...fixtures[0], traits: ['Тамхи татдаггүй', 'Тавилгатай'] },
    { ...fixtures[1], traits: ['Тамхи татдаггүй'] },
    { ...fixtures[2], traits: ['Тамхи татдаггүй', 'Цэвэрч'] },
  ]
  const filter = { ...initialFilters, maxPrice: 800000, conditions: ['Тамхи татдаггүй', 'Тавилгатай'] }
  assert.deepEqual(findListings(samples, filter, 'rooms').map(item => item.id), ['r1'])
  assert.deepEqual(findListings(samples, { ...filter, conditions: ['Тамхи татдаггүй', 'Цэвэрч'] }, 'roommates').map(item => item.id), ['p1'])
  assert.deepEqual(findListings(samples, { ...filter, conditions: ['Тамхи татдаггүй', 'Амьтан зөвшөөрнө'] }, 'rooms').map(item => item.id), ['r1'])
  assert.equal(findListings(samples, { ...filter, maxPrice: 699999 }, 'rooms').length, 0)
})
