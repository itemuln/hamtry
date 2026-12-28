import test from 'node:test'
import assert from 'node:assert/strict'
import { withOlder } from '../src/app/features/chat/service.js'

const items = (...ids) => ids.map((id) => ({ id }))

test('refreshing a thread keeps older loaded messages without duplicates', () => {
  assert.deepEqual(withOlder(items(1, 2, 3, 4), items(3, 4, 5)), items(1, 2, 3, 4, 5))
  assert.deepEqual(withOlder(items(1, 2), items(1, 2, 3)), items(1, 2, 3))
  assert.deepEqual(withOlder(items(1, 2), items(8, 9)), items(8, 9))
  assert.deepEqual(withOlder([], []), [])
})
