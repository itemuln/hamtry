import { noContent, notFound, sendData, userId } from '../../utils/common.js'
import { jsonBody, reportSchema } from '../../utils/validation.js'
import { ERROR, problem } from '../../utils/errors.js'
import { submitReport, listReports, archiveListing } from './service.js'

export function registerModeration(v1, requireUser) {
  v1.post('/reports', requireUser, async (c) => {
    const body = await jsonBody(c, reportSchema)
    const received = await submitReport(c.env.DB, c.get('catalog'), userId(c), body)
    return received ? sendData(c, { status: 'received' }, 201) : notFound(c)
  })
  v1.use('/admin/*', requireUser, async (c, next) =>
    c.get('user').role === 'admin' ? next() : problem(c, 403, ERROR.FORBIDDEN),
  )
  v1.get('/admin/reports', async (c) => c.json({ data: await listReports(c.env.DB) }))
  v1.post('/admin/listings/:id/archive', async (c) => {
    await archiveListing(c.env.DB, c.req.param('id'))
    return noContent(c)
  })
}
