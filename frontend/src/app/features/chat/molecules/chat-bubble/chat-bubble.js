import { renderAttachment } from './attachment.js'
import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js'
import { calendarIcon } from '../../atoms/icons/chat-icons.js'
const formatClock = new Intl.DateTimeFormat('mn-MN', { timeStyle: 'short', hourCycle: 'h23' })

export function createChatBubble(message, { userId, chatId, meetingPrefix, renderDeal, onMeetingDecision, status }) {
  const bubble = document.createElement('div')
  bubble.className = 'chat-bubble'
  const content = document.createElement('div')
  content.className = 'chat-body'
  if (message.deal_id && (message.deal_proposal || message.latest_deal)) {
    renderDeal(content, message)
  } else if (message.meeting_id) {
    content.classList.add('chat-proposal')
    const icon = document.createElement('span')
    icon.className = 'chat-proposal-icon'
    icon.innerHTML = calendarIcon
    const copy = document.createElement('div')
    const title = document.createElement('strong')
    title.textContent = meetingPrefix
    const date = new Date(message.starts_at)
    const details = document.createElement('div')
    details.className = 'chat-meeting-details'
    const day = document.createElement('time')
    day.dateTime = date.toISOString()
    day.textContent = `${date.getMonth() + 1}-р сарын ${date.getDate()} · ${formatClock.format(message.starts_at)}`
    details.append(day)
    if (message.note) {
      const place = document.createElement('span')
      place.className = 'chat-meeting-place'
      place.innerHTML = workspaceIcon('pin')
      const text = document.createElement('span')
      text.textContent = message.note
      place.append(text)
      details.append(place)
    }
    const state = document.createElement('small')
    state.textContent =
      message.meeting_status === 'pending' && message.starts_at <= Date.now()
        ? 'Хугацаа өнгөрсөн'
        : { pending: 'Хариу хүлээж байна', accepted: 'Зөвшөөрсөн', rejected: 'Татгалзсан' }[
            message.meeting_status
          ]
    copy.append(title, details, state)
    if (
      message.meeting_status === 'pending' &&
      message.starts_at > Date.now() &&
      message.proposer_id !== userId
    ) {
      const actions = document.createElement('span')
      actions.className = 'chat-proposal-actions'
      for (const [decision, label] of [
        ['accepted', 'Зөвшөөрөх'],
        ['rejected', 'Татгалзах'],
      ]) {
        const button = document.createElement('hamtry-button')
        button.setAttribute('type', 'button')
        button.setAttribute('variant', decision === 'accepted' ? 'primary' : 'outline')
        button.textContent = label
        button.addEventListener('click', async () => {
          for (const control of actions.children) control.disabled = true
          try {
            await onMeetingDecision(message.meeting_id, decision)
          } catch (error) {
            status(error.message)
            for (const control of actions.children) control.disabled = false
          }
        })
        actions.append(button)
      }
      copy.append(actions)
    }
    content.append(icon, copy)
  } else if (message.attachment_type) {
    renderAttachment(content, chatId, message)
  } else if (message.body.startsWith(meetingPrefix + '\n')) {
    const title = document.createElement('strong')
    title.textContent = meetingPrefix
    const details = document.createElement('span')
    details.textContent = message.body.slice(meetingPrefix.length + 1)
    const icon = document.createElement('span')
    icon.className = 'chat-proposal-icon'
    icon.innerHTML = calendarIcon
    const copy = document.createElement('div')
    copy.append(title, details)
    content.classList.add('chat-proposal')
    content.append(icon, copy)
  } else if (message.ending_id) {
    const link = document.createElement('a')
    link.href = '#dashboard/leases/' + message.ending_id
    link.textContent = 'Хүсэлт харах'
    content.append(message.body, document.createElement('br'), link)
  } else content.textContent = message.body
  bubble.append(content)
  if (message.pending) {
    const pending = document.createElement('small')
    pending.className = 'chat-delivery-pending'
    pending.textContent = 'Илгээж байна…'
    bubble.append(pending)
  }
  if (message.body) {
    const copy = document.createElement('button')
    copy.type = 'button'
    copy.className = 'chat-copy'
    copy.textContent = 'Хуулах'
    copy.setAttribute('aria-label', 'Мессеж хуулах')
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(message.body)
        copy.textContent = 'Хууллаа'
      } catch {
        status('Мессежийг сонгоод хуулна уу.')
      }
    })
    bubble.append(copy)
  }
  return bubble
}
