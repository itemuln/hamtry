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
