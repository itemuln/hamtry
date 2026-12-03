import test from 'node:test'
import assert from 'node:assert/strict'
import { ChatHub } from '../server/chat-hub.js'

test('chat hub sends only a change signal to its connected sockets', async () => {
  const sent = []
  const hub = new ChatHub({ getWebSockets: () => [{ send: (message) => sent.push(message) }] })
  assert.equal((await hub.fetch(new Request('https://chat-hub/notify', { method: 'POST' }))).status, 204)
  assert.deepEqual(sent, ['changed'])
  assert.equal((await hub.fetch(new Request('https://chat-hub/'))).status, 426)
})
