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
