export async function findActiveSessions(db, user) {
  const result = await db
    .prepare(
      `SELECT id, expiresAt, updatedAt, userAgent FROM session
       WHERE userId=? AND julianday(expiresAt)>julianday('now')
       ORDER BY julianday(updatedAt) DESC LIMIT 100`,
    )
    .bind(user)
    .all()
  return result.results
}

export function deleteOtherSession(db, user, id, current) {
  return db.prepare('DELETE FROM session WHERE id=? AND userId=? AND id<>?').bind(id, user, current).run()
}
