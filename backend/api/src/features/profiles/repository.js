import { activeVerification } from '../../auth/account-policy.js'

export function fetchPreferences(db, id) {
  return db.prepare('SELECT * FROM search_preferences WHERE user_id=?').bind(id).first()
}

export async function writePreferences(db, id, body) {
  await db
    .prepare(
      `
      INSERT INTO search_preferences
      (user_id,looking_for,districts,min_price,max_price,matching_notifications,updated_at,
       query,conditions,pets,roommate_preferences)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET looking_for=excluded.looking_for,districts=excluded.districts,
      min_price=excluded.min_price,max_price=excluded.max_price,
      matching_notifications=excluded.matching_notifications,updated_at=excluded.updated_at,
      query=excluded.query,conditions=excluded.conditions,pets=excluded.pets,
      roommate_preferences=COALESCE(excluded.roommate_preferences,search_preferences.roommate_preferences)
    `,
    )
    .bind(
      id,
      body.lookingFor,
      JSON.stringify(body.districts),
      body.minPrice,
      body.maxPrice,
      Number(body.notifications),
      Date.now(),
      body.query,
      JSON.stringify(body.conditions),
      Number(body.pets),
      body.roommate ? JSON.stringify(body.roommate) : null,
    )
    .run()
}

export async function activateAdvertiser(db, id) {
  await db
    .prepare('INSERT OR IGNORE INTO advertiser_profiles (user_id,created_at) VALUES (?,?)')
    .bind(id, Date.now())
    .run()
}

export function fetchProfile(db, id, now = Date.now()) {
  return db
    .prepare(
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
    .bind(now, now, id)
    .first()
}

export async function writeProfile(db, id, body, now = Date.now()) {
  await db.batch([
    db
      .prepare('UPDATE user SET name=?,updatedAt=? WHERE id=?')
      .bind(body.name, new Date(now).toISOString(), id),
    db
      .prepare(
        `
          INSERT INTO profiles (user_id,bio,occupation,updated_at)
          VALUES (?,?,?,?)
          ON CONFLICT(user_id)
          DO UPDATE SET bio=excluded.bio,occupation=excluded.occupation,updated_at=excluded.updated_at
        `,
      )
      .bind(id, body.bio, body.occupation, now),
  ])
}
