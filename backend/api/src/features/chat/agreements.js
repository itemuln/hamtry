import { z } from 'zod'
import { jsonBody } from '../../utils/validation.js'
import { userId, notFound } from '../../utils/common.js'
import { VERIFICATION_MIN, rateLimit, verifiedChecks } from '../../auth/account-policy.js'
import { findChat } from './repository.js'
import { hasPngSignature } from '../../utils/image-signatures.js'

const amount = z.number().int().positive().max(100000000)
const proposal = z.union([
  z.object({ rent: amount }).strict(),
  z
    .object({
      rent: amount,
      deposit: amount.or(z.literal(0)),
      months: z.number().int().min(1).max(120),
      start: z.iso.date(),
      terms: z.string().trim().max(1200),
    })
    .strict(),
])
const decision = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('fill'),
      name: z
        .string()
        .trim()
        .min(2)
        .max(100)
        .regex(/^[^\r\n]+$/),
    })
    .strict(),
  z
    .object({
      action: z.literal('sign'),
      signature: z
        .string()
        .max(120000)
        .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/),
    })
    .strict(),
  z.object({ action: z.enum(['accept', 'decline', 'send']) }).strict(),
])
const pngBytes = (dataUrl) => Uint8Array.from(atob(dataUrl.slice(22)), (char) => char.charCodeAt(0))

// 5 шалгуураас 3-ыг (60%) хоёр тал тус бүр хангасан эсэхийг хадгалах мөчид шалгана.
const eligible = `(SELECT COUNT(*) FROM user u WHERE u.id IN (c.owner_id,c.seeker_id)
 AND u.suspended_at IS NULL AND ${verifiedChecks('u', '?')}>=${VERIFICATION_MIN})=2`
const failure = (c, message, status = 409) => c.json({ error: { code: 'AGREEMENT_STATE', message } }, status)
const locked = 'Гэрээ бөглөхийн тулд хоёр талын баталгаажуулалт тус бүр 60%-д хүрсэн байх шаардлагатай.'

// Төлөв солигдсон үед л шинэ мессеж үүсгэнэ. D1 batch нь бүх бичилтийг нэг transaction-д багтаана.
async function record(c, notify, change, id, label) {
  const db = c.env.DB,
    chat = c.req.param('id'),
    key = crypto.randomUUID()
  const [result] = await db.batch([
    change,
    db
      .prepare(
        `INSERT INTO chat_messages(id,chat_id,sender_id,body,created_at,agreement_id)
 SELECT ?,id,?,?,max(updated_at+1,?,
   coalesce((SELECT max(created_at)+1 FROM chat_messages WHERE chat_id=chats.id),0)),?
 FROM chats WHERE id=? AND changes()=1`,
      )
      .bind(key, userId(c), label, Date.now(), id, chat),
    db
      .prepare(
        `UPDATE chats SET updated_at=(SELECT created_at FROM chat_messages WHERE id=?)
          WHERE id=? AND EXISTS(SELECT 1 FROM chat_messages WHERE id=?)`,
      )
      .bind(key, chat, key),
    db
      .prepare(
        `INSERT OR IGNORE INTO demo_escrows SELECT id,updated_at FROM chat_agreements
 WHERE id=? AND chat_id=? AND status='completed' AND deposit>0`,
      )
      .bind(id, chat),
  ])
  if (!result.meta.changes)
    return failure(c, 'Саналын төлөв өөрчлөгдсөн эсвэл хүлээгдэж буй санал байна. Чатаа шинэчилнэ үү.')
  await notify(c, chat)
  return c.json({ data: { id } })
}
export function registerAgreements(routes, notify) {
  routes.get('/escrows', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT a.id,a.chat_id,a.listing_title,a.deposit,e.created_at,t.end_date,t.refund FROM demo_escrows e
 JOIN chat_agreements a ON a.id=e.agreement_id JOIN chats c ON c.id=a.chat_id
 LEFT JOIN lease_endings t ON t.agreement_id=a.id AND t.state='accepted'
 WHERE ? IN (c.owner_id,c.seeker_id) ORDER BY e.created_at DESC`,
    )
      .bind(userId(c))
      .all()
    return c.json({ data: results })
  })
  const member = async (c, next) => {
    if (!(await findChat(c.env.DB, c.req.param('id'), userId(c)))) return notFound(c)
    return next()
  }
  routes.get('/:id/contract-access', member, async (c) => {
    const now = Date.now()
    const row = await c.env.DB.prepare(`SELECT ${eligible} AS ready FROM chats c WHERE id=?`)
      .bind(now, now, c.req.param('id'))
      .first()
    return row?.ready ? c.json({ data: true }) : failure(c, locked, 403)
  })
  routes.post('/:id/agreements', member, rateLimit('proposal', 15, 60), async (c) => {
    const b = await jsonBody(c, proposal),
      id = crypto.randomUUID(),
      now = Date.now(),
      price = b.deposit === undefined
    const change = c.env.DB.prepare(
      `INSERT INTO chat_agreements(id,chat_id,author_id,listing_title,rent,deposit,
        start_date,months,terms,status,created_at,updated_at)
 SELECT ?,c.id,?,l.title,?,?,?,?,?,'pending',?,? FROM chats c JOIN listings l ON l.id=c.listing_id
 WHERE c.id=? AND l.status='published' AND NOT EXISTS(SELECT 1 FROM chat_agreements a WHERE a.chat_id=c.id AND
 (a.status='pending' OR (a.deposit IS NOT NULL AND a.status!='declined'))) ON CONFLICT DO NOTHING`,
    ).bind(
      id,
      userId(c),
      b.rent,
      b.deposit ?? null,
      b.start ?? null,
      b.months ?? null,
      b.terms ?? null,
      now,
      now,
      c.req.param('id'),
    )
    return record(c, notify, change, id, price ? 'Үнийн санал' : 'Түрээсийн нөхцөл')
  })
  routes.get('/:id/agreements/:deal', member, async (c) => {
    const now = Date.now()
    const data = await c.env.DB.prepare(
      `SELECT a.*, ${eligible} AS ready FROM chat_agreements a JOIN chats c ON c.id=a.chat_id
 WHERE a.id=? AND c.id=?
 AND (c.identity_state='shared' OR (a.owner_name IS NULL AND a.seeker_name IS NULL))
 AND a.status IN ('sent','completed')`,
    )
      .bind(now, now, c.req.param('deal'), c.req.param('id'))
      .first()
    if (!data) return notFound(c)
    if (!data.ready) return failure(c, locked, 403)
    c.header('Cache-Control', 'private, no-store')
    return c.json({ data })
  })
  routes.post('/:id/agreements/:deal', member, rateLimit('agreement', 30, 60), async (c) => {
    const { action, name, signature } = await jsonBody(c, decision),
      db = c.env.DB,
      now = Date.now(),
      chat = c.req.param('id'),
      id = c.req.param('deal'),
      user = userId(c)
    let change, label
    if (action === 'fill') {
      const row = await db
        .prepare(`SELECT owner_id,identity_state,${eligible} AS ready FROM chats c WHERE id=?`)
        .bind(now, now, chat)
        .first()
      if (!row.ready) return failure(c, locked, 403)
      if (row.identity_state !== 'shared')
        return failure(c, 'Эхлээд чатад нэр, зургаа хуваалцахыг зөвшөөрнө үү.', 403)
      const owner = row.owner_id === user,
        field = owner ? 'owner_name' : 'seeker_name',
        peer = owner ? 'seeker_name' : 'owner_name'
      change = db
        .prepare(
          `UPDATE chat_agreements SET ${field}=?,updated_at=?,
          status=CASE WHEN ${peer} IS NULL THEN 'sent' ELSE 'completed' END
 WHERE chat_id=? AND id=? AND status='sent' AND ${field} IS NULL
 AND EXISTS(SELECT 1 FROM chats c WHERE c.id=chat_agreements.chat_id AND c.identity_state='shared' AND ${eligible})`,
        )
        .bind(name, now, chat, id, now, now)
      label = 'Гэрээний мэдээлэл бөглөлөө'
    } else if (action === 'sign') {
      if (!hasPngSignature(pngBytes(signature))) return failure(c, 'Гарын үсгийн зураг буруу байна.', 422)
      const owner = (await findChat(db, chat, user)).owner_id === user,
        field = owner ? 'owner_signature' : 'seeker_signature',
        name = owner ? 'owner_name' : 'seeker_name'
      // Нэрээ бөглөсөн тал л нэг удаа гарын үсэг зурна; дараа нь солихгүй.
      change = db
        .prepare(
          `UPDATE chat_agreements SET ${field}=?,updated_at=?
          WHERE chat_id=? AND id=? AND status IN ('sent','completed') AND ${name} IS NOT NULL AND ${field} IS NULL`,
        )
        .bind(signature, now, chat, id)
      label = 'Гэрээнд гарын үсэг зурлаа'
    } else if (action === 'send') {
      change = db
        .prepare(
          `UPDATE chat_agreements SET status='sent',updated_at=?
          WHERE id=? AND chat_id=? AND status='accepted' AND deposit IS NOT NULL`,
        )
        .bind(now, id, chat)
      label = 'Түрээсийн гэрээ'
    } else {
      const accept = action === 'accept'
      change = db
        .prepare(
          `UPDATE chat_agreements SET status=?,updated_at=?
          WHERE id=? AND chat_id=? AND author_id<>? AND status='pending'`,
        )
        .bind(accept ? 'accepted' : 'declined', now, id, chat, user)
      label = accept ? 'Саналыг зөвшөөрлөө' : 'Саналаас татгалзлаа'
    }
    return record(c, notify, change, id, label)
  })
}
