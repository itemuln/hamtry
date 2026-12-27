import { noContent, sendData, userId } from '../../utils/common.js'
import { listSessions, revokeSession } from './service.js'

export function registerSessions(v1, requireUser) {
  v1.get('/me/sessions', requireUser, async (c) =>
    sendData(c, await listSessions(c.env.DB, userId(c), c.get('session').id)),
  )
  v1.delete('/me/sessions/:id', requireUser, async (c) => {
    await revokeSession(c.env.DB, userId(c), c.req.param('id'), c.get('session').id)
    return noContent(c)
  })
}
