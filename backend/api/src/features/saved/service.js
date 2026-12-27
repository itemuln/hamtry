import { countSaved, insertSaved, deleteSaved } from './repository.js'

export function listSaved(catalog, user) {
  return catalog.listSaved(user)
}

export async function saveListing(db, catalog, user, listing) {
  if (!(await catalog.isPublished(listing))) return 'missing'
  if ((await countSaved(db, user)) >= 100) return 'limit'
  await insertSaved(db, user, listing)
  return 'saved'
}

export function removeSaved(db, user, listing) {
  return deleteSaved(db, user, listing)
}
