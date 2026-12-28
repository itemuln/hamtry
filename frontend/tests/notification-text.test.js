import test from 'node:test'
import assert from 'node:assert/strict'
import { notificationText } from '../src/app/features/notifications/organisms/notification-center/notification-text.js'

const sentence = (item, now) => {
  const { before, after } = notificationText(item, now)
  return before + (item.title || '') + after
}

test('notifications say what happened in a full sentence', () => {
  assert.equal(sentence({ kind: 'publication', title: 'Өрөө' }), 'Өрөө зар бусад хэрэглэгчдэд харагдах боллоо.')
  assert.equal(sentence({ kind: 'inquiry', title: 'Өрөө' }), 'Таны Өрөө зарыг сонирхсон хүн тантай чат эхлүүллээ.')
  const startsAt = Date.UTC(2026, 11, 28, 16, 5)
  const reminder = { kind: 'reminder', title: 'Өрөө', startsAt }
  assert.equal(sentence(reminder, startsAt - 1), '12-р сарын 29-нд 00:05 цагт Өрөө зарын уулзалттай.')
  assert.equal(sentence(reminder, startsAt), '12-р сарын 29-нд 00:05 цагт Өрөө зарын уулзалттай байсан.')
  assert.equal(notificationText(reminder, startsAt).title, 'Уулзалтын цаг өнгөрсөн')
})

test('a deleted listing still leaves a readable sentence', () => {
  assert.equal(sentence({ kind: 'publication', title: null }), 'Зар тань бусад хэрэглэгчдэд харагдах боллоо.')
  assert.equal(sentence({ kind: 'reminder', title: null }), 'уулзалттай.')
})
