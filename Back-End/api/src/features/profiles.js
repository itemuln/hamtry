import { activeVerification } from './account-policy.js'
import { registerProfileDetails } from './profile-details.js'
import { z } from 'zod'
import { conditionLabels, districts } from './listings/index.js'
import { sendData, userId } from '../utils/common.js'
import { profileSchema, jsonBody } from '../utils/validation.js'

export function registerProfiles(v1, requireUser) {
  registerProfileDetails(v1, requireUser)
  const preferences = z
    .object({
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
  v1.get('/me/search-preferences', requireUser, async (c) => {
    const row = await c.env.DB.prepare('SELECT * FROM search_preferences WHERE user_id=?')
      .bind(userId(c))
      .first()
    return sendData(
      c,
      row
        ? {
            lookingFor: row.looking_for,
            districts: JSON.parse(row.districts),
            minPrice: row.min_price,
            maxPrice: row.max_price,
            notifications: Boolean(row.matching_notifications),
            query: row.query,
            conditions: JSON.parse(row.conditions),
            pets: Boolean(row.pets),
          }
        : null,
    )
  })
  v1.put('/me/search-preferences', requireUser, async (c) => {
    const body = await jsonBody(c, preferences)
    await c.env.DB.prepare(
      `
      INSERT INTO search_preferences
      (user_id,looking_for,districts,min_price,max_price,matching_notifications,updated_at,query,conditions,pets)
      VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET looking_for=excluded.looking_for,districts=excluded.districts,
      min_price=excluded.min_price,max_price=excluded.max_price,
      matching_notifications=excluded.matching_notifications,updated_at=excluded.updated_at,
      query=excluded.query,conditions=excluded.conditions,pets=excluded.pets
    `,
    )
      .bind(
        userId(c),
        body.lookingFor,
        JSON.stringify(body.districts),
        body.minPrice,
        body.maxPrice,
        Number(body.notifications),
        Date.now(),
        body.query,
        JSON.stringify(body.conditions),
        Number(body.pets),
      )
      .run()
    return sendData(c, body)
  })

  v1.put('/me/advertiser', requireUser, async (c) => {
    await c.env.DB.prepare('INSERT OR IGNORE INTO advertiser_profiles (user_id,created_at) VALUES (?,?)')
      .bind(userId(c), Date.now())
      .run()
    return sendData(c, { advertiser: true })
  })
  v1.get('/me', requireUser, async (c) => {
    const now = Date.now()
    const user = c.get('user'),
      profile = await c.env.DB.prepare(
        `
          SELECT p.bio,p.occupation,p.highlights,p.interests,p.avatar_key,u.phoneNumberVerified,a.user_id AS advertiser,
                 ${activeVerification('liveness', 'u.id')} AS liveness,
                 ${activeVerification('dan', 'u.id')} AS dan,
                 EXISTS (SELECT 1 FROM verification_checks WHERE user_id=u.id AND status='passed') AS faceCheckPassed,
                 EXISTS (SELECT 1 FROM passkey k WHERE k.userId=u.id) AS hasPasskey
          FROM user u
          LEFT JOIN profiles p ON p.user_id=u.id
          LEFT JOIN advertiser_profiles a ON a.user_id=u.id
          WHERE u.id=?
        `,
      )
        .bind(now, now, user.id)
        .first()
    return c.json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        advertiser: Boolean(profile?.advertiser),
        phoneVerified: Boolean(profile?.phoneNumberVerified),
        verification: {
          liveness: Boolean(profile?.liveness),
          faceCheckPassed: Boolean(profile?.faceCheckPassed),
          dan: Boolean(profile?.dan),
          passkey: Boolean(profile?.hasPasskey),
        },
        details: {
          values: JSON.parse(profile?.highlights || '{}'),
          interests: JSON.parse(profile?.interests || '[]'),
          photo: profile?.avatar_key ? '/api/v1/me/avatar' : '',
        },
        bio: profile?.bio || '',
        occupation: profile?.occupation || '',
      },
    })
  })
  v1.patch('/me', requireUser, async (c) => {
    const body = await jsonBody(c, profileSchema)
    const user = c.get('user'),
      now = Date.now()
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE user SET name=?,updatedAt=? WHERE id=?').bind(
        body.name,
        new Date(now).toISOString(),
        user.id,
      ),
      c.env.DB.prepare(
        `
          INSERT INTO profiles (user_id,bio,occupation,updated_at)
          VALUES (?,?,?,?)
          ON CONFLICT(user_id)
          DO UPDATE SET bio=excluded.bio,occupation=excluded.occupation,updated_at=excluded.updated_at
        `,
      ).bind(user.id, body.bio, body.occupation, now),
    ])
    return sendData(c, body)
  })
}
