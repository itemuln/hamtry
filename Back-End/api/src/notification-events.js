import { conditionLabels } from './features/listings/index.js'

export const notificationKinds = ['message', 'inquiry', 'publication', 'reminder', 'matching']

// Уулзалт батлагдсан үед л хоёр оролцогчид нэг удаагийн сануулга бэлтгэнэ.
export async function scheduleMeetingReminders(db, now = Date.now()) {
  await db
    .prepare(
      `
    INSERT OR IGNORE INTO activity_outbox(id,kind,recipient_id,listing_id,chat_id,meeting_id,starts_at,occurred_at)
    SELECT 'reminder:'||m.id||':'||u.id,'reminder',u.id,c.listing_id,c.id,m.id,m.starts_at,?1
    FROM chat_meetings m JOIN chats c ON c.id=m.chat_id
    JOIN user u ON u.id=c.owner_id OR u.id=c.seeker_id
    WHERE m.status='accepted' AND m.starts_at>?1 AND m.starts_at<=?1+3600000
      AND u.suspended_at IS NULL
  `,
    )
    .bind(now)
    .run()
}

export function savedSearchChecks(listing, search) {
  const codes = JSON.parse(listing.conditions)
  const traits = codes.map((code) => conditionLabels[code]).filter(Boolean)
  const words = search.query.toLocaleLowerCase('mn').split(/\s+/).filter(Boolean)
  const haystack =
    `${listing.title} ${listing.district} ${listing.area} ${listing.description} ${traits.join(' ')}`.toLocaleLowerCase(
      'mn',
    )
  const requested = new Set(JSON.parse(search.conditions))
  if (search.pets) requested.add(conditionLabels.pet_friendly)
  const checks = [...requested].map((label) => traits.includes(label))
  if (words.length) checks.push(words.every((word) => haystack.includes(word)))
  return checks
}

export function matchesSavedSearch(listing, search) {
  return savedSearchChecks(listing, search).every(Boolean)
}

// Нийтлэлийн үйл явдлыг дахин боловсруулахад ижил хэрэглэгчид давхар зар очихгүй.
export async function scheduleMatchingListings(db, event) {
  const listing = await db
    .prepare("SELECT * FROM listings WHERE id=? AND status='published' AND demo=0")
    .bind(event.listing_id)
    .first()
  if (!listing) return
  let cursor = ''
  while (true) {
    const { results } = await db
      .prepare(
        `
      SELECT s.* FROM search_preferences s JOIN user u ON u.id=s.user_id
      WHERE s.matching_notifications=1 AND s.looking_for=? AND s.user_id>? AND s.user_id<>?
        AND s.updated_at<=? AND s.min_price<=? AND s.max_price>=? AND u.suspended_at IS NULL
        AND (json_array_length(s.districts)=0 OR EXISTS(SELECT 1 FROM json_each(s.districts) WHERE value=?))
      ORDER BY s.user_id LIMIT 100
    `,
      )
      .bind(
        listing.kind,
        cursor,
        listing.owner_id,
        event.occurred_at,
        listing.price,
        listing.price,
        listing.district,
      )
      .all()
    const matching = results.filter((search) => matchesSavedSearch(listing, search))
    if (matching.length)
      await db.batch(
        matching.map((search) =>
          db
            .prepare(
              `
      INSERT OR IGNORE INTO activity_outbox(id,kind,recipient_id,listing_id,occurred_at)
      VALUES (?,'matching',?,?,?)
    `,
            )
            .bind(`matching:${event.id}:${search.user_id}`, search.user_id, listing.id, event.occurred_at),
        ),
      )
    if (results.length < 100) break
    cursor = results.at(-1).user_id
  }
}

export async function isCurrentNotification(db, event, now = Date.now()) {
  if (event.kind === 'reminder')
    return Boolean(
      await db
        .prepare(
          "SELECT 1 FROM chat_meetings WHERE id=? AND status='accepted' AND starts_at=? AND starts_at>?",
        )
        .bind(event.meeting_id, event.starts_at, now)
        .first(),
    )
  if (event.kind === 'matching')
    return Boolean(
      await db
        .prepare(
          `
    SELECT 1 FROM search_preferences s JOIN listings l ON l.id=?
    WHERE s.user_id=? AND s.matching_notifications=1 AND l.status='published' AND l.demo=0
  `,
        )
        .bind(event.listing_id, event.recipient_id)
        .first(),
    )
  return true
}
