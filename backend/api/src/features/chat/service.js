import { ApiError, ERROR } from '../../utils/errors.js'
import * as repo from './repository.js'

export async function startChat(db, listingId, userId, authorize, viewerId) {
  const listing = await repo.findListing(db, listingId)
  if (!listing) return { error: 'NOT_FOUND' }
  if (viewerId !== undefined) {
    if (listing.owner_id !== userId || !(await repo.isListingViewer(db, listingId, viewerId)))
      return { error: 'NOT_FOUND' }
    await authorize?.()
    return { data: await repo.createChat(db, listing, viewerId, userId) }
  }
  if (listing.owner_id === userId) return { error: 'SELF_CHAT' }
  await authorize?.()
  return { data: await repo.createChat(db, listing, userId) }
}
export const setPeerBlock = repo.setPeerBlock
export const changeIdentity = repo.setIdentity
export const getChats = (db, userId) => repo.listChats(db, userId)
export const getAcceptedMeetings = (db, userId) => repo.listAcceptedMeetings(db, userId)
export const getChatParticipants = (db, chatId, userId) => repo.findChat(db, chatId, userId)
export async function getMessages(db, chatId, userId, before) {
  if (!(await repo.findChat(db, chatId, userId))) return null
  return repo.listMessages(db, chatId, before)
}
export async function sendMessage(db, chatId, userId, body, key = null) {
  if (!(await repo.findChat(db, chatId, userId))) return null
  const result = await repo.saveMessage(db, chatId, userId, body, key)
  if (result && (result.message.body !== body || result.message.attachment_hash))
    throw new ApiError(409, ERROR.IDEMPOTENCY_CONFLICT)
  return result
}
export async function proposeMeeting(db, chatId, userId, startsAt, note) {
  const chat = await repo.findChat(db, chatId, userId)
  if (!chat) return null
  return repo.createMeeting(db, chat, userId, startsAt, note)
}
export async function respondToMeeting(db, chatId, meetingId, userId, status) {
  if (!(await repo.findChat(db, chatId, userId))) return null
  return repo.decideMeeting(db, chatId, meetingId, userId, status)
}
