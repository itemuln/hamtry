import { sendData, userId } from '../../utils/common.js'
import { problem } from '../../utils/errors.js'
import { rateLimit } from '../../auth/account-policy.js'
import { getVerification, requestVerification } from './service.js'

export function registerIdentityVerification(v1, requireUser) {
  v1.get('/me/verification', requireUser, async (c) =>
    sendData(c, await getVerification(c.env, userId(c), c.get('user').emailVerified)),
  )
  v1.post('/me/verification/:category/:action', requireUser, rateLimit('verification', 8, 300), async (c) => {
    const { category, action } = c.req.param()
    const result = await requestVerification(c.env, userId(c), category, action)
    return result.error ? problem(c, result.status, result.error) : sendData(c, result.data)
  })
}
