export const findListing = (db, id) =>
  db.prepare("SELECT id,owner_id FROM listings WHERE id=? AND status='published' AND demo=0").bind(id).first()
export const findChat = (db, id, userId) =>
  db
    .prepare('SELECT * FROM chats WHERE id=? AND (owner_id=? OR seeker_id=?)')
    .bind(id, userId, userId)
    .first()
export const isListingViewer = (db, listingId, viewerId) =>
  db
    .prepare(
      `SELECT 1 FROM listing_daily_viewers v JOIN user u ON u.id=v.user_id
       JOIN listings l ON l.id=v.listing_id
       WHERE v.listing_id=? AND v.user_id=? AND l.kind='rooms'
         AND u.id<>l.owner_id AND u.suspended_at IS NULL LIMIT 1`,
    )
    .bind(listingId, viewerId)
    .first()

export async function setPeerBlock(db, id, user, blocked) {
  const chat = await findChat(db, id, user)
  if (!chat) return false
  const peer = chat.owner_id === user ? chat.seeker_id : chat.owner_id
  const sql = blocked
    ? 'INSERT INTO chat_blocks VALUES (?,?,unixepoch()*1000) ON CONFLICT DO NOTHING'
    : 'DELETE FROM chat_blocks WHERE blocker_id=? AND blocked_id=?'
  await db.prepare(sql).bind(user, peer).run()
  return true
}

export async function createChat(db, listing, seekerId, initiatorId = seekerId) {
  const blocked = await db
    .prepare(
      `SELECT 1 FROM chat_blocks WHERE (blocker_id=?1 AND blocked_id=?2) OR (blocker_id=?2 AND blocked_id=?1)`,
    )
    .bind(listing.owner_id, seekerId)
    .first()
  if (blocked) return null
  await db
    .prepare(
      `INSERT INTO chats (id,listing_id,seeker_id,owner_id,created_at,updated_at,initiator_id)
         VALUES (?,?,?,?,?,?,?) ON CONFLICT(listing_id,seeker_id) DO NOTHING`,
    )
    .bind(crypto.randomUUID(), listing.id, seekerId, listing.owner_id, Date.now(), Date.now(), initiatorId)
    .run()
  return db
    .prepare('SELECT id FROM chats WHERE listing_id=? AND seeker_id=?')
    .bind(listing.id, seekerId)
    .first()
}
// Зөвшөөрлийг зөвхөн тухайн зарын эзэн, тухайн ярианд өгнө.
export async function setIdentity(db, id, owner, state) {
  return db
    .prepare(
      `UPDATE chats SET identity_state=?, updated_at=MAX(updated_at+1,?)
    WHERE id=? AND owner_id=? RETURNING identity_state`,
    )
    .bind(state, Date.now(), id, owner)
    .first()
}

const visible = "(c.owner_id=?1 OR c.identity_state='shared')"
const peerName = `CASE WHEN ${visible} THEN u.name ELSE 'Нууцлалтай хэрэглэгч' END AS other_name`

export async function listChats(db, userId) {
  // shortcut: only the newest 100 conversations are shown, add cursor paging when accounts can exceed this.
  return (
    await db
      .prepare(
        `SELECT c.id,c.listing_id,l.title AS listing_title,c.owner_id,c.seeker_id,c.updated_at,
       (SELECT id FROM photos WHERE listing_id=l.id AND variant='card' AND l.status='published'
        ORDER BY position LIMIT 1) AS photo_id,
       EXISTS(SELECT 1 FROM blocked_chats WHERE id=c.id) AS blocked,
       EXISTS(SELECT 1 FROM chat_blocks WHERE blocker_id=?1 AND blocked_id=u.id) AS blocked_by_me,
       ${peerName},CASE WHEN c.owner_id=?1 THEN c.identity_state
         WHEN c.identity_state='shared' THEN 'shared' ELSE 'pending' END AS identity_state,
       CASE WHEN ${visible} THEN p.avatar_key IS NOT NULL ELSE 0 END AS has_avatar,
       m.body AS last_message,m.created_at AS last_at,m.sender_id AS last_sender_id,
       own.message_at AS read_at, peer.message_at AS peer_read_at,
       (c.owner_id=?1 AND COALESCE(c.initiator_id,c.seeker_id)=c.seeker_id) AS incoming_request
    FROM chats c JOIN listings l ON l.id=c.listing_id
       JOIN user u ON u.id=CASE WHEN c.owner_id=?1 THEN c.seeker_id ELSE c.owner_id END
    LEFT JOIN profiles p ON p.user_id=u.id
    LEFT JOIN chat_read_receipts own ON own.chat_id=c.id AND own.user_id=?1
    LEFT JOIN chat_read_receipts peer ON peer.chat_id=c.id AND peer.user_id=u.id
    LEFT JOIN chat_messages m ON m.id=(SELECT id FROM chat_messages WHERE chat_id=c.id
         ORDER BY created_at DESC,id DESC LIMIT 1)
    WHERE c.owner_id=?1 OR c.seeker_id=?1 ORDER BY c.updated_at DESC LIMIT 100`,
      )
      .bind(userId)
      .all()
  ).results
}
export async function listMessages(db, chatId, before) {
  return (
    await db
      .prepare(
        `SELECT m.id,m.sender_id,m.body,m.created_at,m.ending_id,m.meeting_id,m.attachment_type,m.attachment_name,
                p.starts_at,p.note,p.status AS meeting_status,p.proposer_id,
                a.id AS deal_id,a.rent,a.deposit,a.author_id,a.status AS deal_status,a.months,a.start_date,a.terms,
                a.owner_name IS NOT NULL AS owner_filled,a.seeker_name IS NOT NULL AS seeker_filled,
                a.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM chat_messages older
                  WHERE older.agreement_id=a.id AND older.created_at<m.created_at) AS deal_proposal,
                NOT EXISTS(SELECT 1 FROM chat_messages newer
                  WHERE newer.agreement_id=a.id AND newer.created_at>m.created_at) AS latest_deal
         FROM chat_messages m LEFT JOIN chat_agreements a ON a.id=m.agreement_id
         LEFT JOIN chat_meetings p ON p.id=m.meeting_id WHERE m.chat_id=?
         AND (? IS NULL OR (m.created_at,m.id) < (SELECT created_at,id FROM chat_messages WHERE id=? AND chat_id=?))
         ORDER BY m.created_at DESC,m.id DESC LIMIT 100`,
      )
      .bind(chatId, before, before, chatId)
      .all()
  ).results.reverse()
}
export async function listAcceptedMeetings(db, userId) {
  // shortcut: cap upcoming appointments at 100; add paging when accounts can exceed this.
  return (
    await db
      .prepare(
        `SELECT p.id,p.chat_id,p.starts_at,p.note,l.title AS listing_title,
                (SELECT id FROM photos WHERE listing_id=l.id AND variant='card' ORDER BY position LIMIT 1) AS photo_id,
                ${peerName}
         FROM chat_meetings p JOIN chats c ON c.id=p.chat_id
         JOIN listings l ON l.id=c.listing_id
         JOIN user u ON u.id=CASE WHEN c.owner_id=?1 THEN c.seeker_id ELSE c.owner_id END
         WHERE (c.owner_id=?1 OR c.seeker_id=?1) AND p.status='accepted' AND p.starts_at>?
         ORDER BY p.starts_at LIMIT 100`,
      )
      .bind(userId, Date.now())
      .all()
  ).results
}
export async function saveMessage(db, chatId, senderId, body, key, attachment = null) {
  const id = crypto.randomUUID()
  await db.batch([
    db
      .prepare(
        `
      INSERT INTO chat_messages (id,chat_id,sender_id,body,created_at,idempotency_key,
        attachment_key,attachment_name,attachment_type,attachment_hash)
      SELECT ?,id,?,?,MAX(updated_at+1,?),?,?,?,?,? FROM chats
      WHERE id=? AND (owner_id=? OR seeker_id=?)
      ON CONFLICT(chat_id,sender_id,idempotency_key) DO NOTHING
    `,
      )
      .bind(
        id,
        senderId,
        body,
        Date.now(),
        key,
        attachment?.key ?? null,
        attachment?.name ?? null,
        attachment?.type ?? null,
        attachment?.hash ?? null,
        chatId,
        senderId,
        senderId,
      ),
    db
      .prepare(
        `
      UPDATE chats SET updated_at=(SELECT created_at FROM chat_messages WHERE id=?)
      WHERE id=? AND EXISTS (SELECT 1 FROM chat_messages WHERE id=?)
    `,
      )
      .bind(id, chatId, id),
  ])
  const row = key
    ? db
        .prepare(
          `
          SELECT id,sender_id,body,created_at,attachment_name,attachment_type,attachment_hash FROM chat_messages
          WHERE chat_id=? AND sender_id=? AND idempotency_key=?
        `,
        )
        .bind(chatId, senderId, key)
    : db
        .prepare(
          `SELECT id,sender_id,body,created_at,attachment_name,attachment_type,attachment_hash
          FROM chat_messages WHERE id=?`,
        )
        .bind(id)
  const message = await row.first()
  return message && { message, created: message.id === id }
}
export async function createMeeting(db, chat, userId, startsAt, note) {
  const now = Date.now()
  const messageId = crypto.randomUUID()
  const meeting = {
    id: crypto.randomUUID(),
    starts_at: startsAt,
    note,
    meeting_status: 'pending',
    proposer_id: userId,
  }
  await db.batch([
    db
      .prepare(
        'INSERT INTO chat_meetings (id,chat_id,proposer_id,starts_at,note,created_at) VALUES (?,?,?,?,?,?)',
      )
      .bind(meeting.id, chat.id, userId, startsAt, note, now),
    db
      .prepare(
        `INSERT INTO chat_messages (id,chat_id,sender_id,body,created_at,meeting_id)
         SELECT ?,id,?,?,MAX(updated_at+1,?),? FROM chats WHERE id=?`,
      )
      .bind(messageId, userId, 'Уулзалтын санал', now, meeting.id, chat.id),
    db
      .prepare('UPDATE chats SET updated_at=(SELECT created_at FROM chat_messages WHERE id=?) WHERE id=?')
      .bind(messageId, chat.id),
  ])
  return meeting
}
export async function decideMeeting(db, chatId, meetingId, userId, status) {
  const updated = await db
    .prepare(
      `UPDATE chat_meetings SET status=? WHERE id=? AND chat_id=? AND proposer_id!=?
       AND status='pending' AND starts_at>?`,
    )
    .bind(status, meetingId, chatId, userId, Date.now())
    .run()
  if (!updated.meta.changes) return null
  await db
    .prepare('UPDATE chats SET updated_at=MAX(updated_at+1,?) WHERE id=?')
    .bind(Date.now(), chatId)
    .run()
  return { id: meetingId, status }
}
