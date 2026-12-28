import { useEffect } from '@hamtry/library'

const formatShortDay = new Intl.DateTimeFormat('mn-MN', { month: 'numeric', day: 'numeric' })
export function setupConversations({ session, root, page, find, listen, initials, isRoommateSeeker,
  consentFor, peerPhoto, displayName, readTimes, updateDashboardCounts }) {
  const savedRows = find('.chat-saved-list'),
    rows = find('.chat-conversation-list')
  const search = find('.chat-search input'),
    requestToggle = find('.chat-requests-toggle')
  const messagesToggle = find('.chat-messages-toggle')
  let requestOnly = false
  const savedPlaces = () => {
    const ids = new Set(root.state.saved.get())
    return [
      ...new Map(
        [...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()]
          .filter((item) => ids.has(item.id) && !item.demo && item.ownerId !== session.userId)
          .map((item) => [item.id, item]),
      ).values(),
    ]
  }
  const filterRows = () => {
    const query = search.value.trim().toLocaleLowerCase()
    for (const row of page.querySelectorAll('.chat-conversation'))
      row.hidden =
        !row.dataset.search.includes(query) ||
        (requestOnly ? row.dataset.pending !== 'true' : row.dataset.declined === 'true')
    const visible = [savedRows, rows].map((target) =>
      Boolean(target.querySelector('.chat-conversation:not([hidden])')),
    )
    savedRows.hidden = savedRows.previousElementSibling.hidden = !visible[0]
    rows.hidden = Boolean(query || requestOnly) && !visible[1]
    rows.previousElementSibling.hidden = true
    find('.chat-search-empty').textContent = requestOnly ? 'Чатын хүсэлт алга.' : 'Илэрц алга.'
    find('.chat-search-empty').hidden = !(query || requestOnly) || visible.some(Boolean)
  }
  const selectRequests = (active) => {
    requestOnly = active
    messagesToggle.setAttribute('aria-pressed', String(!active))
    requestToggle.setAttribute('aria-pressed', String(active))
    filterRows()
  }
  const renderRows = (places = savedPlaces()) => {
    const paired = new Set(),
      seen = session.userId ? readTimes() : {}
    savedRows.replaceChildren()
    rows.replaceChildren()
    const appendRow = (target, place, thread) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chat-conversation'
      if (
        !thread?.blocked &&
        thread?.last_sender_id &&
        thread.last_sender_id !== session.userId &&
        thread.last_at > Math.max(seen[thread.id] || 0, thread.read_at || 0)
      )
        button.dataset.unread = ''
      button.dataset.pending = String(
        Boolean(thread && isRoommateSeeker(thread) && ['pending', 'private'].includes(consentFor(thread))),
      )
      button.dataset.declined = String(Boolean(thread && consentFor(thread) === 'private'))
      if (thread) button.dataset.chatId = thread.id
      else button.dataset.listingId = place.id
      if ((thread && session.selected === thread.id) || (!thread && session.draftListing === place.id))
        button.setAttribute('aria-current', 'true')
      // Teams шиг: ярианд хүний нэр + сүүлийн мессеж; чатгүй хадгалсан зарт зарын зураг + нэр.
      const avatar = thread ? peerPhoto(thread) : place.image
      const cover = document.createElement(avatar ? 'img' : 'span')
      cover.className = 'chat-avatar'
      if (avatar) {
        cover.src = avatar
        cover.alt = ''
        cover.loading = 'lazy'
      } else {
        cover.textContent = initials(thread ? displayName(thread) : place.title)
        cover.setAttribute('aria-hidden', 'true')
      }
      const copy = document.createElement('span')
      copy.className = 'chat-conversation-copy'
      const title = document.createElement('strong')
      title.textContent = thread ? displayName(thread) : place.title
      const detail = document.createElement('small')
      detail.textContent = !thread
        ? 'Чат эхлүүлэх'
        : thread.last_message
          ? `${session.userId && thread.last_sender_id === session.userId ? 'Та: ' : ''}${thread.last_message}`
          : thread.listing_title
      if (thread?.blocked) detail.textContent = 'Харилцах боломжгүй'
      if (thread && session.unsent.has(thread.id))
        detail.textContent = `Илгээгдээгүй: ${session.unsent.get(thread.id) || 'Хавсралт'}`
      copy.append(title)
      // Нууцлалтай хүмүүс ижил нэртэй тул чат бүрийг зараар нь ялгана.
      if (thread && detail.textContent !== thread.listing_title) {
        const listing = document.createElement('small')
        listing.className = 'chat-conversation-listing'
        listing.textContent = thread.listing_title
        copy.append(listing)
      }
      copy.append(detail)
      if (thread?.last_at) {
        const when = document.createElement('time')
        when.className = 'chat-conversation-time'
        when.dateTime = new Date(thread.last_at).toISOString()
        when.textContent =
          new Date(thread.last_at).toDateString() === new Date().toDateString()
            ? 'Өнөөдөр'
            : formatShortDay.format(thread.last_at)
        copy.append(when)
      }
      button.dataset.search = [title.textContent, detail.textContent, thread?.listing_title, place?.title]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
      button.append(cover, copy)
      target.append(button)
    }
    for (const place of places) {
      const attached = session.chats.filter((item) => item.listing_id === place.id)
      if (!attached.length) appendRow(savedRows, place)
      for (const thread of attached) {
        paired.add(thread.id)
        appendRow(savedRows, place, thread)
      }
    }
    for (const thread of session.chats) if (!paired.has(thread.id)) appendRow(rows, null, thread)
    for (const [target, message] of [
      [savedRows, 'Хадгалсан зар алга.'],
      [rows, 'Өөр харилцан яриа алга.'],
    ]) {
      if (target.childElementCount) continue
      const hint = document.createElement('p')
      hint.className = 'chat-list-empty'
      hint.textContent = message
      target.append(hint)
    }
    updateDashboardCounts()
    filterRows()
  }
  listen(search, 'input', filterRows)
  listen(messagesToggle, 'click', () => selectRequests(false))
  listen(requestToggle, 'click', () => selectRequests(true))
  useEffect(() => {
    const places = savedPlaces()
    if (!page.hidden) renderRows(places)
  })
  return { selectRequests, renderRows, savedRows, rows }
}
