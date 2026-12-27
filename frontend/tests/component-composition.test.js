import test from 'node:test'
import assert from 'node:assert/strict'
import { createChatBubble } from '../src/app/features/chat/molecules/chat-bubble/chat-bubble.js'
import { chatThreadMarkup } from '../src/app/features/chat/organisms/chat-thread/markup.js'
import { createSwipeCard } from '../src/app/features/discovery/molecules/swipe-card/swipe-card.js'

// Small DOM double for renderer contracts; browser layout is not tested here.
function element() {
  return {
    children: [], attrs: {}, listeners: {}, selectors: new Map(),
    className: '', textContent: '', innerHTML: '',
    append(...nodes) { this.children.push(...nodes) },
    setAttribute(name, value) { this.attrs[name] = value },
    addEventListener(name, callback) { this.listeners[name] = callback },
    querySelector(selector) {
      if (!this.selectors.has(selector)) this.selectors.set(selector, element())
      return this.selectors.get(selector)
    },
    classList: { add() {} },
  }
}
function withDom(t) {
  const prev = globalThis.document
  globalThis.document = { createElement: element }
  t.after(() => {
    if (prev === undefined) delete globalThis.document
    else globalThis.document = prev
  })
}
const bubbleOptions = { userId: 'me', chatId: 'thread', meetingPrefix: 'Meeting', status() {} }

test('chat bubble renders literal message text, pending label and copy control', t => {
  withDom(t)
  const text = '<img src=x onerror=alert(1)>'
  const bubble = createChatBubble({ body: text, pending: true }, bubbleOptions)
  assert.equal(bubble.className, 'chat-bubble')
  assert.equal(bubble.children[0].textContent, text)
  assert.equal(bubble.children[0].innerHTML, '')
  assert.equal(bubble.children[1].className, 'chat-delivery-pending')
  assert.equal(bubble.children[2].attrs['aria-label'], 'Мессеж хуулах')
})

test('meeting bubble sends the decision through its supplied handler', async t => {
  withDom(t)
  const calls = []
  const bubble = createChatBubble({
    body: '', meeting_id: 'm1', starts_at: Date.now() + 60000,
    meeting_status: 'pending', proposer_id: 'peer',
  }, { ...bubbleOptions, onMeetingDecision: async (...args) => calls.push(args) })
  const buttons = bubble.children[0].children[1].children[3].children
  await buttons[0].listeners.click()
  assert.deepEqual(calls, [['m1', 'accepted']])
  assert.ok(buttons.every(button => button.disabled))
})

test('chat thread composes the message list and composer markup', () => {
  const markup = chatThreadMarkup()
  for (const selector of ['chat-thread-messages', 'chat-compose', 'chat-message-input', 'chat-send', 'chat-photo-input'])
    assert.ok(markup.includes(selector), selector)
})

test('swipe card displays listing information while the back card is inert', t => {
  withDom(t)
  const listing = { kind: 'roommates', title: 'Profile', price: 500000, traits: ['Wi-Fi', 'Pets', 'Clean', 'Extra'] }
  const card = createSwipeCard(listing, true)
  assert.equal(card.inert, true)
  assert.match(card.className, /dd-behind/)
  assert.equal(card.querySelector('h2').textContent, 'Profile')
  assert.match(card.querySelector('strong').textContent, /^Төсөв/)
  assert.equal(card.querySelector('.dd-copy div').children.length, 3)
})
