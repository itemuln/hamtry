import { registerDiscovery } from '../discovery/controller.js'
import { registerLeases } from './leases.js'
import { registerAgreements } from './agreements.js'
import { registerAttachments } from './attachments.js'
import { notFound, userId } from '../../utils/common.js'
import { ERROR, problem } from '../../utils/errors.js'
import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody } from '../../utils/validation.js'
import { requireVerification, rateLimit } from '../../auth/account-policy.js'
import { trustedOrigins } from '../../auth/config.js'
import * as service from './service.js'

export const startChatSchema = z
  .object({ listingId: z.string().uuid(), viewerId: z.string().min(1).max(128).optional() })
  .strict()
export const chatMessageSchema = z
  .object({ body: z.string().trim().min(1).max(1000), idempotencyKey: z.string().uuid().optional() })
  .strict()
export const meetingSchema = z
  .object({ startsAt: z.number().int(), note: z.string().trim().max(240) })
  .strict()
export const meetingDecisionSchema = z.object({ status: z.enum(['accepted', 'rejected']) }).strict()

async function publishChange(c, chatId) {
  if (!c.env.CHAT_HUB) return
  const chat = await service.getChatParticipants(c.env.DB, chatId, userId(c)).catch(() => null)
  if (!chat) return
  await Promise.allSettled(
    [chat.owner_id, chat.seeker_id].map((id) =>
      Promise.resolve().then(() =>
        c.env.CHAT_HUB.getByName(id).fetch('https://chat-hub/notify', { method: 'POST' }),
      ),
    ),
  )
}

export function chatController(requireUser) {
  const routes = new Hono()
  routes.use('*', requireUser)
  registerDiscovery(routes, publishChange)
  routes.on(['PUT', 'DELETE'], '/:id/block', async (c) => {
    const blocked = c.req.method === 'PUT'
    const id = c.req.param('id')
    if (!(await service.setPeerBlock(c.env.DB, id, userId(c), blocked))) return notFound(c)
    await publishChange(c, id)
    return c.json({ data: blocked ? { blocked: true } : { blockedByMe: false } })
  })
  routes.use('/:id/*', async (c, next) => {
    const blocked = await c.env.DB.prepare('SELECT 1 FROM blocked_chats WHERE id=?')
      .bind(c.req.param('id'))
      .first()
    if (blocked) return notFound(c)
    await next()
  })
  registerLeases(routes, publishChange)
  registerAttachments(routes, publishChange)
  registerAgreements(routes, publishChange)
  routes.get('/events', rateLimit('websocket', 30, 60), async (c) => {
    if (c.req.header('Upgrade')?.toLowerCase() !== 'websocket') return problem(c, 426, ERROR.INVALID_QUERY)
    if (!trustedOrigins(c.env, new URL(c.req.url).origin).includes(c.req.header('Origin')))
      return problem(c, 403, ERROR.INVALID_ORIGIN)
    if (!c.env.CHAT_HUB) return problem(c, 503, ERROR.INTERNAL_ERROR)
    return c.env.CHAT_HUB.getByName(userId(c)).fetch('https://chat-hub/connect', {
      headers: { Upgrade: 'websocket', 'X-Session-Id': c.get('session').id, 'X-Account-Id': userId(c) },
    })
  })
  routes.get('/', async (c) => c.json({ data: await service.getChats(c.env.DB, userId(c)) }))
  routes.get('/meetings', async (c) =>
    c.json({ data: await service.getAcceptedMeetings(c.env.DB, userId(c)) }),
  )
  routes.post('/', rateLimit('conversation', 12, 60), async (c) => {
    const body = await jsonBody(c, startChatSchema)
    const result = await service.startChat(
      c.env.DB,
      body.listingId,
      userId(c),
      () => requireVerification(c.env.DB, userId(c), { level: true }),
      body.viewerId,
    )
    if (result.error === 'NOT_FOUND') return notFound(c)
    if (result.error === 'SELF_CHAT') return problem(c, 409, ERROR.SELF_CHAT)
    if (!result.data) return problem(c, 403, ERROR.CHAT_BLOCKED)
    await publishChange(c, result.data.id)
    return c.json(result, 201)
  })
  routes.put('/:id/identity', rateLimit('identity-sharing', 20, 60), async (c) => {
    const { state } = await jsonBody(
      c,
      z.object({ state: z.enum(['pending', 'private', 'shared']) }).strict(),
    )
    const id = c.req.param('id')
    const data = await service.changeIdentity(c.env.DB, id, userId(c), state)
    if (!data) return notFound(c)
    await publishChange(c, id)
    return c.json({ data })
  })
  routes.get('/:id/messages', async (c) => {
    const messages = await service.getMessages(
      c.env.DB,
      c.req.param('id'),
      userId(c),
      c.req.query('before') || null,
    )
    return messages ? c.json({ data: messages }) : notFound(c)
  })
  routes.post('/:id/messages', rateLimit('message', 45, 60), async (c) => {
    const body = await jsonBody(c, chatMessageSchema)
    const result = await service.sendMessage(
      c.env.DB,
      c.req.param('id'),
      userId(c),
      body.body,
      body.idempotencyKey,
    )
    if (!result) return notFound(c)
    if (result.created && c.env.CHAT_HUB) {
      const notification = publishChange(c, c.req.param('id'))
      try {
        c.executionCtx.waitUntil(notification)
      } catch {
        await notification
      }
    }
    return c.json({ data: result.message }, result.created ? 201 : 200)
  })
  routes.post('/:id/meetings', async (c) => {
    const body = await jsonBody(c, meetingSchema)
    if (body.startsAt <= Date.now() || body.startsAt > Date.now() + 365 * 86400000)
      return problem(c, 422, ERROR.INVALID_FIELD)
    const meeting = await service.proposeMeeting(
      c.env.DB,
      c.req.param('id'),
      userId(c),
      body.startsAt,
      body.note,
    )
    if (meeting) await publishChange(c, c.req.param('id'))
    return meeting ? c.json({ data: meeting }, 201) : notFound(c)
  })
  routes.post('/:id/meetings/:meetingId/decision', async (c) => {
    const body = await jsonBody(c, meetingDecisionSchema)
    const result = await service.respondToMeeting(
      c.env.DB,
      c.req.param('id'),
      c.req.param('meetingId'),
      userId(c),
      body.status,
    )
    if (result) await publishChange(c, c.req.param('id'))
    return result ? c.json({ data: result }) : notFound(c)
  })
  return routes
}
