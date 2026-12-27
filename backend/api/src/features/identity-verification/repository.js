export function findPassedFaceCheck(db, id) {
  return db
    .prepare("SELECT 1 FROM verification_checks WHERE user_id=? AND status='passed' LIMIT 1")
    .bind(id)
    .first()
}

export function recordVerification(db, id, category, now, expiresAt) {
  return db
    .prepare(
      `INSERT INTO identity_verifications (user_id,category,verified_at,expires_at)
      VALUES (?,?,?,?)
      ON CONFLICT(user_id,category) DO UPDATE SET verified_at=excluded.verified_at, expires_at=excluded.expires_at`,
    )
    .bind(id, category, now, expiresAt)
    .run()
}

export function revokeVerification(db, id, category) {
  return db
    .prepare('DELETE FROM identity_verifications WHERE user_id=? AND category=?')
    .bind(id, category)
    .run()
}
