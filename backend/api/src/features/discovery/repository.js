// Хамтрагч хайгчтай холбогдохын өмнө өөрийн нийтэлсэн өрөөтэй эсэхийг шалгана.
export const findPublishedTarget = (db, listingId) =>
  db
    .prepare("SELECT kind, owner_id FROM listings WHERE id=? AND status='published' AND demo=0")
    .bind(listingId)
    .first()

export const hasPublishedRoom = async (db, ownerId) =>
  Boolean(
    await db
      .prepare(
        "SELECT 1 FROM listings WHERE owner_id=? AND kind='rooms' AND status='published' AND demo=0 LIMIT 1",
      )
      .bind(ownerId)
      .first(),
  )
