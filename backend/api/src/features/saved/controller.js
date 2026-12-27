import { noContent, notFound, sendData, userId } from '../../utils/common.js'
import { ERROR, problem } from '../../utils/errors.js'
import { listSaved, saveListing, removeSaved } from './service.js'

export function registerSaved(v1, requireUser) {
  v1.get('/saved', requireUser, async (c) => sendData(c, await listSaved(c.get('catalog'), userId(c))))
  v1.put('/saved/:id', requireUser, async (c) => {
    const result = await saveListing(c.env.DB, c.get('catalog'), userId(c), c.req.param('id'))
    if (result === 'missing') return notFound(c)
    if (result === 'limit') return problem(c, 409, ERROR.SAVED_LIMIT)
    return noContent(c)
  })
  v1.delete('/saved/:id', requireUser, async (c) => {
    await removeSaved(c.env.DB, userId(c), c.req.param('id'))
    return noContent(c)
  })
}
