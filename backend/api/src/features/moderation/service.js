import { upsertReport, findOpenReports, archiveAndResolve } from './repository.js'

export async function submitReport(db, catalog, user, body) {
  if (!(await catalog.isPublished(body.listingId))) return false
  await upsertReport(db, user, body)
  return true
}

export function listReports(db) {
  return findOpenReports(db)
}

export function archiveListing(db, listing) {
  return archiveAndResolve(db, listing)
}
