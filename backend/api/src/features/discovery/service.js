import { startChat, sendMessage } from '../chat/service.js'
import { findPublishedTarget, hasPublishedRoom } from './repository.js'

// Чат бүрд нэг хэрэглэгчийн анхны мэндчилгээг сүлжээ тасарсан ч давхардуулахгүй.
export async function greetListing(db, listingId, sender, authorize) {
  const target = await findPublishedTarget(db, listingId)
  if (!target) return { error: 'NOT_FOUND' }
  if (target.owner_id === sender) return { error: 'SELF_CHAT' }
  if (target.kind === 'roommates' && !(await hasPublishedRoom(db, sender)))
    return { error: 'DISCOVERY_ROOM_REQUIRED' }
  const thread = await startChat(db, listingId, sender, authorize)
  if (thread.error) return thread
  if (!thread.data) return { error: 'CHAT_BLOCKED' }
  const chatId = thread.data.id
  const greeting = await sendMessage(db, chatId, sender, 'Hi', 'discovery-greeting')
  if (!greeting) return { error: 'NOT_FOUND' }
  return { data: { chatId, created: greeting.created } }
}
