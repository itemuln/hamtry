import test from 'node:test'
import assert from 'node:assert/strict'
import { readRoute } from '../src/app/routing/routes.js'
import { direction } from '../src/app/features/discovery/gesture.js'

test('discovery has its own route', () => {
  assert.deepEqual(readRoute('#discover'), {page:'discover'})
})
test('snap, flick and full swipe thresholds work in either direction', () => {
  assert.equal(direction(2, 360, 1), 0)
  assert.equal(direction(-45, 360, 450), 0)
  assert.equal(direction(45, 360, 50), 1)
  assert.equal(direction(-105, 360, 850), -1)
  assert.equal(direction(130, 800, 800), 1)
})

test('discovery coexists with lease and blocked-user routes', () => {
  assert.deepEqual(readRoute('#blocked'), { page: 'blocked' })
  assert.deepEqual(readRoute('#dashboard/leases/ending-id'), {
    page: 'dashboard', section: 'leases', requestId: 'ending-id',
  })
  assert.deepEqual(readRoute('#discover'), { page: 'discover' })
  assert.deepEqual(readRoute('#listing/room-id'), { page: 'detail', id: 'room-id' })
})
