import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogQuery, initialFilters } from '../src/app/features/search/model.js'

test('reset restores the same unfiltered result key rather than showing filtered results', () => {
  const route = { page: 'rooms' }
  const all = catalogQuery(route, initialFilters, 'rooms')
  assert.notEqual(catalogQuery(route, { ...initialFilters, district: 'Сүхбаатар' }, 'rooms'), all)
  assert.equal(catalogQuery(route, { ...initialFilters }, 'rooms'), all)
  assert.notEqual(catalogQuery({page:'map'}, initialFilters, 'rooms'), all)
  assert.notEqual(catalogQuery({page:'roommates'}, initialFilters, 'rooms'), all)
})
test('query key canonicalizes conditions and ignores district for roommate search', () => {
  const route = { page: 'roommates' }
  const a = { ...initialFilters, district: 'Баянгол', conditions: ['Wi-Fi','Цэвэрч'] }
  const b = { ...initialFilters, conditions: ['Цэвэрч','Wi-Fi'] }
  assert.equal(catalogQuery(route,a,'rooms'),catalogQuery(route,b,'rooms'))
})

test('room and roommate conditions stay separate when switching searches', async () => {
  const { listingTraits } = await import('../src/app/features/search/options.js')
  const conditions = ['Тамхи татдаггүй', 'Wi-Fi', 'Цэвэрч', 'Цэвэрч', 'Гэрээс ажилладаг', 'Тавилгатай']
  const query = page => new URLSearchParams(catalogQuery({ page }, { ...initialFilters, conditions, pets: true }, page)).get('conditions')
  assert.equal(query('rooms'), 'furnished,non_smoking,pet_friendly,wifi')
  assert.equal(query('map'), query('rooms'))
  assert.equal(query('roommates'), 'non_smoking,tidy,work_from_home')
  assert.deepEqual(listingTraits({ kind: 'rooms', traits: conditions }), ['Тамхи татахгүй орчин', 'Wi-Fi', 'Тавилгатай'])
  assert.deepEqual(listingTraits({ kind: 'roommates', traits: conditions }), ['Тамхи татдаггүй', 'Цэвэрч', 'Гэрээс ажилладаг'])
})
