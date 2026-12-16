import { onCleanup } from '@hamtry/library'
import { request } from '../../state/api.js'

export function setupAttachments(form, input, listen, status) {
  const preview = form.querySelector('.chat-attachment-preview')
  let attachment, url
  const clear = () => {
    if (url) URL.revokeObjectURL(url)
    attachment = url = undefined
    preview.replaceChildren()
    preview.hidden = input.required = true
  }
  onCleanup(clear)

  function select(field, photo) {
    const file = field.files[0]
    field.value = ''
    if (!file) return
    const valid = photo ? /\.(png|webp|jpe?g)$/i : /\.(pdf|txt)$/i
    if (!valid.test(file.name) || !file.size || file.size > 8 * 1024 * 1024 || file.name.length > 160) {
      status(
        photo
          ? '8 МБ хүртэлх JPEG, PNG эсвэл WebP зураг сонгоно уу.'
          : '8 МБ хүртэлх PDF эсвэл текст файл сонгоно уу.',
      )
      return
    }
    clear()
    attachment = file
    const item = document.createElement(photo ? 'img' : 'span')
    if (photo) {
      url = URL.createObjectURL(file)
      item.src = url
      item.alt = 'Илгээх зураг'
    } else item.textContent = file.name
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = '×'
    remove.setAttribute('aria-label', 'Хавсралт хасах')
    remove.addEventListener('click', clear)
    preview.replaceChildren(item, remove)
    preview.hidden = input.required = false
    status('')
    input.focus()
  }
  for (const [name, photo] of [
    ['photo', true],
    ['file', false],
  ]) {
    const field = form.querySelector(`.chat-${name}-input`)
    listen(field, 'change', () => select(field, photo))
  }
  return {
    clear,
    get file() {
      return attachment
    },
  }
}

export function postMessage(chat, body, idempotencyKey, file) {
  const url = '/api/v1/chats/' + encodeURIComponent(chat)
  if (!file) return request(url + '/messages', { method: 'POST', body: { body, idempotencyKey } })
  const upload = new FormData()
  upload.set('file', file)
  upload.set('body', body)
  upload.set('idempotencyKey', idempotencyKey)
  return request(url + '/attachments', { method: 'POST', body: upload })
}

export function renderAttachment(container, chat, message) {
  const link = document.createElement('a')
  link.href = `/api/v1/chats/${encodeURIComponent(chat)}/attachments/${encodeURIComponent(message.id)}`
  link.download = message.attachment_name
  const photo = message.attachment_type.startsWith('image/')
  if (photo) {
    const image = document.createElement('img')
    image.src = link.href
    image.alt = 'Хавсаргасан зураг татах'
    image.loading = 'lazy'
    image.className = 'chat-message-photo'
    link.append(image)
  } else link.textContent = message.attachment_name
  container.append(link)
  if (message.body !== (photo ? 'Зураг' : 'Файл')) {
    const caption = document.createElement('p')
    caption.textContent = message.body
    container.append(caption)
  }
}
