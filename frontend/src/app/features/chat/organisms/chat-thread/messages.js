import { accountCache } from '../../../../shared/http/client.js'
import { createChatBubble } from '../../molecules/chat-bubble/chat-bubble.js'
import { decideMeeting } from '../../service.js'
const formatDay = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium' })
export function createMessageRenderer({ session, root, list, deals, status, show, meetingPrefix }) {
  const addMessage = (message) => {
    const mine = message.sender_id === session.userId
    const previous = list.lastElementChild?.classList.contains('chat') ? list.lastElementChild : null
    const day = new Date(message.created_at).toDateString()
    if (previous?.dataset.day !== day) {
      const divider = document.createElement('p')
      divider.className = 'chat-day'
      divider.textContent = formatDay.format(message.created_at)
      list.append(divider)
    }
    // Teams шиг: нэг хүний 5 минут дотор дараалсан мессежийг нэг бүлэгт нэгтгэнэ.
    const grouped =
      previous?.dataset.day === day &&
      previous.dataset.sender === message.sender_id &&
      message.created_at - Number(previous.dataset.at) < 300000
    const row = document.createElement('div')
    row.className = `chat ${mine ? 'chat-end' : 'chat-start'}${grouped ? '' : ' chat-group'}`
    Object.assign(row.dataset, { sender: message.sender_id, at: message.created_at, day })
    const bubble = createChatBubble(message, {
      userId: session.userId,
      chatId: session.selected,
      meetingPrefix,
      renderDeal: (content, item) => deals.card(content, item, session.chats.find(thread => thread.id === session.selected)),
      onMeetingDecision: async (meetingId, decision) => {
        const owner = session.userId
        await decideMeeting(session.selected, meetingId, decision)
        accountCache.invalidate(owner, ['/api/v1/chats/meetings', '/api/v1/me/notifications'])
        await show(session.selected)
        if (decision === 'accepted') root.dispatchEvent(new Event('hamtry-meetings-changed'))
        root.dispatchEvent(new Event('hamtry-notifications-changed'))
      },
      status,
    })
    row.append(bubble)
    list.append(row)
  }
  return addMessage
}
