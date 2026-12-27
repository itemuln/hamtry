import { z } from 'zod'
import { userId, notFound, sendData } from '../../utils/common.js'
import { ERROR, problem } from '../../utils/errors.js'
import { jsonBody } from '../../utils/validation.js'
import { rateLimit, requireVerification } from '../../auth/account-policy.js'
import { greetListing } from './service.js'

export const greetingSchema = z.object({ listingId: z.string().uuid() }).strict()

export function registerDiscovery(routes, publishChange) {
  routes.post('/discovery', rateLimit('conversation', 12, 60), rateLimit('message', 45, 60), async (c) => {
    const { listingId } = await jsonBody(c, greetingSchema)
    const sender = userId(c)
    const result = await greetListing(c.env.DB, listingId, sender, () =>
      requireVerification(c.env.DB, sender, { level: true }),
    )
    if (result.error === 'SELF_CHAT') return problem(c, 409, ERROR.SELF_CHAT)
    if (result.error === 'CHAT_BLOCKED') return problem(c, 403, ERROR.CHAT_BLOCKED)
    if (result.error === 'DISCOVERY_ROOM_REQUIRED') return problem(c, 403, ERROR.DISCOVERY_ROOM_REQUIRED)
    if (result.error) return notFound(c)
    if (result.data.created) await publishChange(c, result.data.chatId)
    return sendData(c, result.data, result.data.created ? 201 : 200)
  })
}
