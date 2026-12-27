import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboardAccess } from '../src/app/features/dashboard/access.js'
test('only real rooms unlock dashboard, with draft-only access before first publication', () => {
  assert.equal(dashboardAccess([]), null)
  assert.equal(dashboardAccess([{kind:'roommates',status:'published'}, {kind:'rooms',status:'published',demo:true}]), null)
  assert.equal(dashboardAccess([{kind:'rooms',status:'draft'}]), 'drafts')
  for (const status of ['published','archived']) {
    assert.equal(dashboardAccess([{kind:'rooms',status}]), 'dashboard')
  }
})
