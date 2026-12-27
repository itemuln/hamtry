import {
  fetchPreferences,
  writePreferences,
  activateAdvertiser,
  fetchProfile,
  writeProfile,
} from './repository.js'

export async function getPreferences(db, user) {
  const row = await fetchPreferences(db, user)
  return row
    ? {
        ...(row.roommate_preferences ? { roommate: JSON.parse(row.roommate_preferences) } : {}),
        lookingFor: row.looking_for,
        districts: JSON.parse(row.districts),
        minPrice: row.min_price,
        maxPrice: row.max_price,
        notifications: Boolean(row.matching_notifications),
        query: row.query,
        conditions: JSON.parse(row.conditions),
        pets: Boolean(row.pets),
      }
    : null
}

export async function setPreferences(db, user, body) {
  await writePreferences(db, user, body)
  return getPreferences(db, user)
}

export async function becomeAdvertiser(db, user) {
  await activateAdvertiser(db, user)
  return { advertiser: true }
}

export async function getProfile(db, user) {
  const profile = await fetchProfile(db, user.id)
  return {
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
  }
}

export async function updateProfile(db, user, body) {
  await writeProfile(db, user, body)
  return body
}
