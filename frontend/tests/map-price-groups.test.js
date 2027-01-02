import test from 'node:test'
import assert from 'node:assert/strict'
import { groupPrices } from '../src/app/features/map/organisms/apartment-map/price-groups.js'

const items = [
  { id: 'one', location: [0, 0] },
  { id: 'two', location: [10, 4], saved: true },
  { id: 'three', location: [110, 0] },
]
const project = ([x, y]) => ({ x, y })
const groups = entries => entries.map(group => group.members.map(item => item.id))

test('nearby prices share a pin only while their screen positions overlap', () => {
  assert.deepEqual(groups(groupPrices(items, project)), [['one', 'two'], ['three']])
  const zoomed = ([x, y]) => ({ x: x * 12, y: y * 12 })
  assert.deepEqual(groups(groupPrices(items, zoomed)), [['one'], ['two'], ['three']])
  assert.deepEqual(groups(groupPrices([], project)), [])
})

test('coincident listings remain individually selectable with selected listing first', () => {
  const samePoint = () => ({ x: 100, y: 100 })
  const grouped = groupPrices(items, samePoint, 'two')
  assert.deepEqual(groups(grouped), [['two', 'one', 'three']])
  assert.equal(grouped[0].members[0].saved, true)
  assert.equal(items[0].id, 'one')
})
