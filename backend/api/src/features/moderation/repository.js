export function upsertReport(db, user, body) {
  return db
    .prepare(
      `INSERT INTO reports (id,reporter_id,listing_id,reason,created_at)
      VALUES (?,?,?,?,?)
      ON CONFLICT(reporter_id,listing_id)
      DO UPDATE SET reason=excluded.reason,status=?`,
    )
    .bind(crypto.randomUUID(), user, body.listingId, body.reason, Date.now(), 'open')
    .run()
}

export async function findOpenReports(db) {
  const result = await db
    .prepare(
      `SELECT id,listing_id,reason,status,created_at FROM reports
      WHERE status='open' ORDER BY created_at LIMIT 100`,
    )
    .all()
  return result.results
}

export function archiveAndResolve(db, listing) {
  return db.batch([
    db.prepare("UPDATE listings SET status='archived',updated_at=? WHERE id=?").bind(Date.now(), listing),
    db.prepare("UPDATE reports SET status='resolved' WHERE listing_id=?").bind(listing),
  ])
}
