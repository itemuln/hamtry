import { noContent, sendData, userId } from '../utils/common.js'

export function registerSessions(v1, requireUser) {
  v1.get('/me/sessions', requireUser, async (c) => {
    const sessions = await c.env.DB.prepare(
      `
      SELECT id, expiresAt, updatedAt, userAgent FROM session
      WHERE userId=? AND julianday(expiresAt)>julianday('now')
      ORDER BY julianday(updatedAt) DESC LIMIT 100
    `,
    )
      .bind(userId(c))
      .all()
    const current = c.get('session').id
    return sendData(
      c,
      sessions.results.map((session) => ({
        ...session,
        current: session.id === current,
      })),
    )
  })
  v1.delete('/me/sessions/:id', requireUser, async (c) => {
    await c.env.DB.prepare('DELETE FROM session WHERE id=? AND userId=? AND id<>?')
      .bind(c.req.param('id'), userId(c), c.get('session').id)
      .run()
    return noContent(c)
  })
}
