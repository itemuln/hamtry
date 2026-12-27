import { z } from 'zod'
import { jsonBody } from '../../utils/validation.js'
import { notFound, userId } from '../../utils/common.js'
import { rateLimit } from '../../auth/account-policy.js'

const ending = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('request'),
      date: z.iso.date(),
      reason: z.string().trim().min(1).max(500),
      refund: z.number().int().min(0).max(100000000),
    })
    .strict(),
  z.object({ action: z.enum(['accept', 'decline', 'cancel']), requestId: z.uuid() }).strict(),
])
const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
const invalid = (c) =>
  c.json(
    { error: { code: 'LEASE_STATE', message: 'Гэрээний төлөв, огноо эсвэл барьцааны дүнг шалгана уу.' } },
    409,
  )
const leases = `SELECT a.id,a.chat_id,c.listing_id,a.listing_title,a.rent,a.deposit,a.start_date,a.months,a.terms,
 CASE WHEN c.identity_state='shared' THEN a.owner_name END AS owner_name,
 CASE WHEN c.identity_state='shared' THEN a.seeker_name END AS seeker_name,
 a.owner_signature IS NOT NULL AND a.seeker_signature IS NOT NULL AS signed,
 date(a.start_date,'+'||a.months||' months') AS expires,
 e.id AS requestId,e.state,e.end_date,e.refund,e.reason,e.requester_id=?1 AS mine,e.created_at,e.decided_at
 FROM chat_agreements a JOIN chats c ON c.id=a.chat_id
 LEFT JOIN lease_endings e ON e.agreement_id=a.id AND e.state IN ('pending','accepted')
 WHERE ?1 IN (c.owner_id,c.seeker_id) AND a.status IN ('sent','completed')`

export function registerLeases(routes, notify) {
  routes.get('/blocks', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT c.id,c.listing_id,l.title,b.created_at,
      CASE WHEN c.owner_id=?1 OR c.identity_state='shared' THEN u.name ELSE 'Нууцлалтай хэрэглэгч' END AS name
      FROM chat_blocks b JOIN user u ON u.id=b.blocked_id JOIN chats c ON c.id=(
        SELECT id FROM chats WHERE (owner_id=b.blocker_id AND seeker_id=b.blocked_id)
        OR (owner_id=b.blocked_id AND seeker_id=b.blocker_id) ORDER BY updated_at DESC LIMIT 1
      ) JOIN listings l ON l.id=c.listing_id WHERE b.blocker_id=?1 ORDER BY b.created_at DESC`,
    )
      .bind(userId(c))
      .all()
    return c.json({ data: results })
  })
  routes.get('/leases', async (c) => {
    const { results } = await c.env.DB.prepare(leases + ' ORDER BY a.updated_at DESC')
      .bind(userId(c))
      .all()
    return c.json({ data: { items: results, today: today() } })
  })
  routes.post('/:id/leases/:deal/ending', rateLimit('lease-ending', 12, 60), async (c) => {
    const db = c.env.DB,
      user = userId(c),
      chat = c.req.param('id'),
      deal = c.req.param('deal')
    const body = await jsonBody(c, ending)
    const row = await db
      .prepare(leases + ' AND a.id=? AND a.chat_id=?')
      .bind(user, deal, chat)
      .first()
    if (!row) return notFound(c)
    const day = today(),
      now = Date.now()
    if (!row.signed || !row.expires || day >= row.expires) return invalid(c)
    let change, key, label
    if (body.action === 'request') {
      if (
        body.date < day ||
        body.date < row.start_date ||
        body.date >= row.expires ||
        body.refund > row.deposit
      )
        return invalid(c)
      key = crypto.randomUUID()
      change = db
        .prepare(
          `INSERT INTO lease_endings(id,agreement_id,requester_id,end_date,reason,refund,state,created_at)
       VALUES(?,?,?,?,?,?,'pending',?) ON CONFLICT DO NOTHING`,
        )
        .bind(key, deal, user, body.date, body.reason, body.refund, now)
      label = 'Гэрээг эрт дуусгах хүсэлт ирлээ.'
    } else {
      key = body.requestId
      const cancel = body.action === 'cancel'
      if (body.action === 'accept' && row.end_date < day) return invalid(c)
      const state = { accept: 'accepted', decline: 'declined', cancel: 'cancelled' }[body.action]
      change = db
        .prepare(
          `UPDATE lease_endings SET state=?,decided_at=?
      WHERE id=? AND agreement_id=? AND state='pending' AND (requester_id=?)=?`,
        )
        .bind(state, now, key, deal, user, Number(cancel))
      label = {
        accept: 'Гэрээ дуусгахыг зөвшөөрлөө.',
        decline: 'Гэрээ дуусгах хүсэлтээс татгалзлаа.',
        cancel: 'Гэрээ дуусгах хүсэлтийг цуцаллаа.',
      }[body.action]
    }
    const message = crypto.randomUUID()
    const [result] = await db.batch([
      change,
      db
        .prepare(
          `INSERT INTO chat_messages(id,chat_id,sender_id,body,created_at,ending_id)
      SELECT ?,id,?,?,max(updated_at+1,?),? FROM chats WHERE id=? AND changes()=1`,
        )
        .bind(message, user, label, now, key, chat),
      db
        .prepare(
          `UPDATE chats SET updated_at=(SELECT created_at FROM chat_messages WHERE id=?)
      WHERE id=? AND changes()=1`,
        )
        .bind(message, chat),
    ])
    if (!result.meta.changes) return invalid(c)
    await notify(c, chat)
    return c.json({ data: { id: key } })
  })
}
