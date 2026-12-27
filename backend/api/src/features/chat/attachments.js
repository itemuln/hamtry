import { notFound, userId } from '../../utils/common.js'
import { ERROR, problem } from '../../utils/errors.js'
import { inspectImage } from '../../utils/image-validation.js'
import { rateLimit } from '../../auth/account-policy.js'
import { findChat, saveMessage } from './repository.js'
import { z } from 'zod'

const fields = z.object({
  idempotencyKey: z.string().uuid(),
  body: z.string().trim().max(1000),
})
const MAX_BYTES = 8 * 1024 * 1024

function fileType(bytes, name) {
  if (/\.(png|jpe?g|webp)$/i.test(name)) return inspectImage(bytes).mime
  if (/\.pdf$/i.test(name) && new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-')
    return 'application/pdf'
  if (/\.txt$/i.test(name) && !bytes.includes(0)) {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      return 'text/plain'
    } catch {
      return null
    }
  }
  return null
}

export function registerAttachments(routes, publishChange) {
  routes.get('/:id/attachments/:messageId', async (c) => {
    const item = await c.env.DB.prepare(
      `SELECT m.attachment_key,m.attachment_name,m.attachment_type
      FROM chat_messages m JOIN chats c ON c.id=m.chat_id
      WHERE c.id=?1 AND m.id=?2 AND (c.owner_id=?3 OR c.seeker_id=?3)`,
    )
      .bind(c.req.param('id'), c.req.param('messageId'), userId(c))
      .first()
    if (!item?.attachment_key) return notFound(c)
    if (!c.env.PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    const object = await c.env.PHOTOS.get(item.attachment_key)
    if (!object) return notFound(c)
    const inline = item.attachment_type.startsWith('image/')
    return new Response(object.body, {
      headers: {
        'Content-Type': item.attachment_type,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Content-Disposition': inline
          ? 'inline'
          : "attachment; filename*=UTF-8''" + encodeURIComponent(item.attachment_name).replaceAll("'", '%27'),
      },
    })
  })
  routes.post('/:id/attachments', rateLimit('chat-upload', 15, 300), async (c) => {
    const id = c.req.param('id'),
      user = userId(c),
      { DB, PHOTOS } = c.env
    if (!(await findChat(DB, id, user))) return notFound(c)
    if (!PHOTOS) return problem(c, 503, ERROR.MEDIA_UNAVAILABLE)
    let form
    try {
      form = await c.req.formData()
    } catch {
      return problem(c, 400, ERROR.INVALID_UPLOAD)
    }
    const file = form.get('file')
    const data = fields.safeParse({
      body: form.get('body') || '',
      idempotencyKey: form.get('idempotencyKey'),
    })
    if (
      !data.success ||
      !(file instanceof File) ||
      !file.size ||
      file.size > MAX_BYTES ||
      file.name.length > 160
    )
      return problem(c, 422, ERROR.INVALID_UPLOAD)
    const name = file.name.replace(/[\\/\p{Cc}\p{Cf}]/gu, '_')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const type = fileType(bytes, name)
    if (!type) return problem(c, 422, ERROR.INVALID_UPLOAD)
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
    const key = 'chat/' + crypto.randomUUID()
    const body = data.data.body || (type.startsWith('image/') ? 'Зураг' : 'Файл')
    await PHOTOS.put(key, bytes)
    let result
    try {
      result = await saveMessage(DB, id, user, body, data.data.idempotencyKey, { key, type, name, hash })
    } finally {
      if (!result?.created) await PHOTOS.delete(key)
    }
    if (!result) return notFound(c)
    const { attachment_hash, ...message } = result.message
    if (attachment_hash !== hash || message.body !== body || message.attachment_name !== name)
      return problem(c, 409, ERROR.IDEMPOTENCY_CONFLICT)
    if (result.created) await publishChange(c, id)
    return c.json({ data: message }, result.created ? 201 : 200)
  })
}
