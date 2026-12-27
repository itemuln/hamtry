import { findActiveSessions, deleteOtherSession } from './repository.js'

export async function listSessions(db, user, current) {
  const sessions = await findActiveSessions(db, user)
  return sessions.map((session) => ({ ...session, current: session.id === current }))
}

export function revokeSession(db, user, id, current) {
  return deleteOtherSession(db, user, id, current)
}
