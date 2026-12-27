export async function countSaved(db, user) {
  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM saved_listings WHERE user_id=?')
    .bind(user)
    .first()
  return row.count
}

export function insertSaved(db, user, listing) {
  return db
    .prepare(
      'INSERT INTO saved_listings (user_id,listing_id,created_at) VALUES (?,?,?) ON CONFLICT DO NOTHING',
    )
    .bind(user, listing, Date.now())
    .run()
}

export function deleteSaved(db, user, listing) {
  return db.prepare('DELETE FROM saved_listings WHERE user_id=? AND listing_id=?').bind(user, listing).run()
}
