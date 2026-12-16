import { noContent, notFound, sendData, userId } from '../utils/common.js'
import { ERROR, problem } from '../utils/errors.js'

export const MAX_DOCX_SIZE = 20 * 1024 * 1024
const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function registerContractDocuments(app, requireUser) {
  const path = '/me/documents'
  const item = path + '/:id'
  const owned = (c) =>
    c.env.DB.prepare('SELECT * FROM contract_documents WHERE owner_id=? AND id=?')
      .bind(userId(c), c.req.param('id'))
      .first()

  app.get(path, requireUser, async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT id, name, size, updated_at AS updatedAt
       FROM contract_documents WHERE owner_id=? ORDER BY updated_at DESC`,
    )
      .bind(userId(c))
      .all()
    return sendData(c, results)
  })

  app.get(item, requireUser, async (c) => {
    const row = await owned(c)
    if (!row) return notFound(c)
    if (!c.env.PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    const file = await c.env.PHOTOS.get(row.object_key)
    if (!file) return notFound(c)
    return new Response(file.body, {
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.name).replace(/'/g, '%27')}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Document-Updated-At': String(row.updated_at),
      },
    })
  })

  app.on(['POST', 'PUT'], item, requireUser, async (c) => {
    const id = c.req.param('id')
    const create = c.req.method === 'POST'
    if (!/^document-[a-f0-9-]{36}$/.test(id)) return problem(c, 422, ERROR.INVALID_UPLOAD)
    if (!c.env.PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    const previous = await owned(c)
    if (!create && !previous) return notFound(c)
    if (create && previous) return c.body(null, 409)
    const form = await c.req.formData().catch(() => null)
    const file = form?.get('file')
    if (
      !(file instanceof File) ||
      file.name.length > 180 ||
      !/\.docx$/i.test(file.name) ||
      file.size < 4 ||
      file.size > MAX_DOCX_SIZE
    )
      return problem(c, 422, ERROR.INVALID_UPLOAD)
    const signature = new DataView(await file.slice(0, 4).arrayBuffer())
    if (signature.getUint32(0) !== 0x504b0304) return problem(c, 422, ERROR.INVALID_UPLOAD)

    const key = `contracts/${crypto.randomUUID()}`
    const now = Date.now()
    await c.env.PHOTOS.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: mime } })
    let result
    try {
      result = create
        ? await c.env.DB.prepare(
            `INSERT INTO contract_documents (id,owner_id,object_key,name,size,updated_at)
             VALUES (?,?,?,?,?,?) ON CONFLICT(owner_id,id) DO NOTHING`,
          )
            .bind(id, userId(c), key, file.name, file.size, now)
            .run()
        : await c.env.DB.prepare(
            `UPDATE contract_documents SET object_key=?,name=?,size=?,updated_at=?
             WHERE owner_id=? AND id=? AND object_key=?`,
          )
            .bind(key, file.name, file.size, now, userId(c), id, previous.object_key)
            .run()
    } catch (error) {
      await c.env.PHOTOS.delete(key)
      throw error
    }
    if (!result.meta.changes) {
      await c.env.PHOTOS.delete(key)
      return c.body(null, 409)
    }
    if (previous) c.executionCtx.waitUntil(c.env.PHOTOS.delete(previous.object_key))
    return noContent(c)
  })

  app.delete(item, requireUser, async (c) => {
    if (!c.env.PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    const row = await c.env.DB.prepare(
      'DELETE FROM contract_documents WHERE owner_id=? AND id=? RETURNING object_key',
    )
      .bind(userId(c), c.req.param('id'))
      .first()
    if (row) c.executionCtx.waitUntil(c.env.PHOTOS.delete(row.object_key))
    return noContent(c)
  })
}
