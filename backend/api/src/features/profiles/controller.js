import { interests } from './interest-schema.js'
import { registerProfileDetails } from './details-controller.js'
import { z } from 'zod'
import { conditionLabels, districts } from '../listings/index.js'
import { sendData, userId } from '../../utils/common.js'
import { profileSchema, jsonBody } from '../../utils/validation.js'
import { getPreferences, setPreferences, becomeAdvertiser, getProfile, updateProfile } from './service.js'

const ageBand = z.enum(['18–24', '25–29', '30–39', '40–49', '50+'])
const unique = (items) => new Set(items).size === items.length
const roommate = z
  .object({
    ageBand: ageBand.nullable(),
    ageBands: z.array(ageBand).max(5).refine(unique),
    interests: z.array(interests).max(5).refine(unique),
  })
  .strict()

export const preferences = z
  .object({
    roommate: roommate.optional(),
    lookingFor: z.enum(['rooms', 'roommates']),
    districts: z.array(z.enum(districts)).max(9),
    minPrice: z.number().int().min(0).max(10000000),
    maxPrice: z.number().int().min(0).max(10000000),
    notifications: z.boolean(),
    query: z.string().trim().max(100).default(''),
    conditions: z
      .array(z.enum(Object.values(conditionLabels)))
      .max(8)
      .default([]),
    pets: z.boolean().default(false),
  })
  .strict()
  .refine((value) => value.minPrice <= value.maxPrice)

export function registerProfiles(v1, requireUser) {
  registerProfileDetails(v1, requireUser)
  v1.get('/me/search-preferences', requireUser, async (c) =>
    sendData(c, await getPreferences(c.env.DB, userId(c))),
  )
  v1.put('/me/search-preferences', requireUser, async (c) =>
    sendData(c, await setPreferences(c.env.DB, userId(c), await jsonBody(c, preferences))),
  )
  v1.put('/me/advertiser', requireUser, async (c) => sendData(c, await becomeAdvertiser(c.env.DB, userId(c))))
  v1.get('/me', requireUser, async (c) => c.json({ data: await getProfile(c.env.DB, c.get('user')) }))
  v1.patch('/me', requireUser, async (c) =>
    sendData(c, await updateProfile(c.env.DB, userId(c), await jsonBody(c, profileSchema))),
  )
}
