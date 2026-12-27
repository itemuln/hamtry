import { savedSearchChecks } from '../notifications/events.js'

export async function viewerMatches(db, ownerId) {
  const { results } = await db
    .prepare(
      `SELECT l.id AS listingId,l.title,l.district,l.price,l.area,l.description,l.conditions,l.demo,
      u.id AS viewerId,CASE WHEN c.id IS NOT NULL THEN u.name END AS name,
      -- Тухайн хүнтэй аль ч зар дээрх мессежтэй чатыг, дараа нь энэ зарынхыг, эцэст нь сүүлийнхийг нээнэ.
      COALESCE(
        (SELECT x.id FROM chats x WHERE ((x.owner_id=l.owner_id AND x.seeker_id=u.id)
          OR (x.owner_id=u.id AND x.seeker_id=l.owner_id))
          AND EXISTS(SELECT 1 FROM chat_messages m WHERE m.chat_id=x.id) ORDER BY x.updated_at DESC LIMIT 1),
        c.id,
        (SELECT x.id FROM chats x WHERE (x.owner_id=l.owner_id AND x.seeker_id=u.id)
          OR (x.owner_id=u.id AND x.seeker_id=l.owner_id) ORDER BY x.updated_at DESC LIMIT 1)) AS chatId,
      p.bio,p.occupation,p.highlights,p.interests,p.avatar_key IS NOT NULL AS hasPhoto,
      u.phoneNumberVerified AS phoneVerified,u.emailVerified,
      (SELECT r.title FROM listings r WHERE r.owner_id=u.id AND r.kind='roommates' AND r.status='published'
        ORDER BY r.updated_at DESC LIMIT 1) AS publicName,
      (SELECT r.description FROM listings r WHERE r.owner_id=u.id AND r.kind='roommates' AND r.status='published'
        ORDER BY r.updated_at DESC LIMIT 1) AS publicAbout,
      s.roommate_preferences AS viewerPreferences, own.roommate_preferences AS ownerPreferences,
      s.districts,s.min_price,s.max_price,s.conditions AS requested,s.pets,s.query,MAX(v.day) AS lastView
    FROM listings l JOIN listing_daily_viewers v ON v.listing_id=l.id
    JOIN user u ON u.id=v.user_id AND u.suspended_at IS NULL AND u.id<>l.owner_id
    JOIN search_preferences s ON s.user_id=u.id AND s.looking_for='rooms'
    LEFT JOIN search_preferences own ON own.user_id=l.owner_id
    LEFT JOIN chats c ON c.listing_id=l.id AND c.seeker_id=u.id AND c.owner_id=l.owner_id
    LEFT JOIN profiles p ON p.user_id=u.id
    WHERE l.owner_id=? AND l.kind='rooms' AND (
      (l.status='published' AND l.demo=0) OR (l.status='archived' AND l.demo=1 AND c.id IS NOT NULL)
    )
    GROUP BY l.id,u.id`,
    )
    .bind(ownerId)
    .all()

  const ranked = []
  for (const row of results) {
    const districts = JSON.parse(row.districts)
    const checks = savedSearchChecks(row, { ...row, conditions: row.requested })
    if (districts.length) checks.push(districts.includes(row.district))
    if (row.min_price || row.max_price) {
      checks.push(row.price >= row.min_price && (!row.max_price || row.price <= row.max_price))
    }
    const matched = checks.filter(Boolean).length
    if (checks.length && !matched) continue
    const roomFit = checks.length ? matched / checks.length : null
    const owner = JSON.parse(row.ownerPreferences || '{}')
    const viewer = JSON.parse(row.viewerPreferences || '{}')
    const interests = JSON.parse(row.interests || '[]')
    const fit = roommateFit(owner, viewer.ageBand, interests, roomFit)
    ranked.push({ ...row, ...fit })
  }

  ranked.sort(
    (a, b) =>
      a.demo - b.demo ||
      b.ratio - a.ratio ||
      b.lastView.localeCompare(a.lastView) ||
      a.listingId.localeCompare(b.listingId) ||
      a.viewerId.localeCompare(b.viewerId),
  )
  const unique = new Map()
  for (const { viewerId, listingId, title, name, chatId, ratio, ...row } of ranked) {
    if (!unique.has(viewerId))
      unique.set(viewerId, {
        viewerId,
        listingId,
        title,
        // Өөрөө нийтэлсэн өрөөний хамтрагчийн зар нь нээлттэй профайл тул нэрийг нь шууд ашиглана.
        name: row.publicName || name,
        chatId,
        score: Math.floor(ratio * 100),
        ...(row.breakdown ? { breakdown: row.breakdown } : {}),
        // Нэр чат үүссэний дараа л; зураг болон профайлын тайлбар үргэлж харагдана.
        profile: {
          bio: row.bio || row.publicAbout || '',
          occupation: row.occupation || '',
          values: JSON.parse(row.highlights || '{}'),
          interests: JSON.parse(row.interests || '[]'),
          photo: row.hasPhoto ? `/api/v1/me/viewer-matches/${encodeURIComponent(viewerId)}/avatar` : '',
          phoneVerified: Boolean(row.phoneVerified),
          emailVerified: Boolean(row.emailVerified),
        },
      })
    if (unique.size === 5) break
  }
  return [...unique.values()]
}

// Нэг төрөлд олон сонирхол сонгоход бусад шалгуурын жин өөрчлөгдөхгүй.
export function roommateFit(owner, ageBand, interests, roomFit) {
  const parts = []
  const breakdown = {}
  if (owner.ageBands?.length) {
    breakdown.age = !ageBand ? 'unknown' : owner.ageBands.includes(ageBand) ? 'match' : 'outside'
    parts.push(breakdown.age === 'match' ? 1 : 0)
  }
  if (owner.interests?.length) {
    const matched = owner.interests.filter((id) => interests.includes(id))
    breakdown.interests = { matched, total: owner.interests.length, known: interests.length > 0 }
    parts.push(matched.length / owner.interests.length)
  }
  if (!parts.length) return { ratio: roomFit ?? 1 }
  if (roomFit !== null) {
    breakdown.room = Math.floor(roomFit * 100)
    parts.push(roomFit)
  }
  return { ratio: parts.reduce((a, b) => a + b, 0) / parts.length, breakdown }
}
