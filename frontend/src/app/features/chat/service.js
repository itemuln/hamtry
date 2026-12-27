import { request } from "../../shared/http/client.js"

export function postMessage(chat, body, idempotencyKey, file) {
  const url = '/api/v1/chats/' + encodeURIComponent(chat)
  if (!file) return request(url + '/messages', { method: 'POST', body: { body, idempotencyKey } })
  const upload = new FormData()
  upload.set('file', file)
  upload.set('body', body)
  upload.set('idempotencyKey', idempotencyKey)
  return request(url + '/attachments', { method: 'POST', body: upload })
}

export function decideMeeting(chatId, meetingId, decision) {
  return request(
    `/api/v1/chats/${encodeURIComponent(chatId)}/meetings/${encodeURIComponent(meetingId)}/decision`,
    { method: 'POST', body: { status: decision } },
  )
}
