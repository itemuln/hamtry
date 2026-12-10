import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../../state/api.js'

const calendarIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>'
const sendIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 12 20 4l-4 16-4-7Z"/><path d="m12 13 8-9"/></svg>'
const chatIcon ='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9h8m-8 3h5"/></svg>'
const formatTime = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' })
const formatClock = new Intl.DateTimeFormat('mn-MN', { timeStyle: 'short', hourCycle: 'h23' })
const formatDay = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium' })
const formatShortDay = new Intl.DateTimeFormat('mn-MN', { month: 'numeric', day: 'numeric' })
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toLocaleUpperCase()
const meetingPrefix = 'Уулзалтын санал'
const preview = import.meta.env?.DEV ? {
  id: 'chat-preview', listing_id: 'preview', listing_title: 'Төвийн гэрэлтэй өрөө',
  other_name: 'Бат', last_message: meetingPrefix, last_at: Date.now(),
} : null
const previewMessages = [
  { id: 'preview-1', sender_id: 'preview', body: 'Сайн байна уу? Энэ өрөө сул байгаа юу?', created_at: Date.now() - 3600000 },
  { id: 'preview-2', sender_id: 'preview', body: 'Маргааш өрөөг үзэж болох уу?', created_at: Date.now() - 1800000 },
  { id: 'preview-3', sender_id: 'preview', body: meetingPrefix, created_at: Date.now() - 600000,
    meeting_id: 'preview-meeting', starts_at: Date.now() + 86400000, note: 'Орцны үүдэнд уулзъя', meeting_status: 'pending', proposer_id: 'preview' },
]

export function chatMarkup() {
  return `<section class="provider-chat" aria-label="Чат" hidden>
    <div class="chat-shell">
      <nav class="chat-app-rail" aria-label="Модулиуд">
        <a href="#profile" data-workspace="profile"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Профайл</span></a><a href="#security" data-workspace="security"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg><span>Аюулгүй байдал</span></a><a href="#chat" data-workspace="chat">${chatIcon}<span>Чат</span></a>
      </nav>
      <section class="profile-screen" aria-label="Миний профайл" hidden><div class="profile-screen-content"></div></section>
      <section class="security-screen" aria-label="Аюулгүй байдал" hidden></section>
      <aside class="chat-conversations" aria-label="Хадгалсан зар ба чат">
        <header class="chat-rail-head"><h2>Чат</h2></header>
        <label class="chat-search"><span class="sr-only">Чат хайх</span><input type="search" placeholder="Харилцан яриа хайх…" autocomplete="off"></label>
        <h3 class="chat-section-title">Хадгалсан</h3><div class="chat-saved-list"></div>
        <h3 class="chat-section-title">Сүүлийн</h3><div class="chat-conversation-list"></div>
        <p class="chat-search-empty" hidden>Илэрц алга.</p>
      </aside>
      <section class="chat-thread" aria-label="Харилцан яриа">
        <header class="chat-thread-header" hidden>
          <span class="chat-person-avatar" data-chat-initial aria-hidden="true"></span>
          <div><h2 data-chat-name></h2><a data-chat-context-title></a><small data-chat-presence></small></div>
        </header>
        <div class="chat-thread-messages" role="log" aria-live="polite" hidden></div>
        <div class="chat-empty" role="status"><span aria-hidden="true">${chatIcon}</span><p></p><hamtry-button class="chat-login" variant="outline" type="button" hidden>Нэвтрэх</hamtry-button></div>
        <small class="chat-live-state" data-chat-live aria-live="polite" hidden></small>
        <form class="chat-compose" hidden>
          <input aria-label="Мессеж бичих" id="chat-message-input" name="message" maxlength="1000" autocomplete="off" placeholder="Мессеж бичих…" required>
          <hamtry-button class="chat-meeting" variant="ghost" type="button" aria-label="Уулзалт товлох" title="Уулзалт товлох">${calendarIcon}</hamtry-button>
          <hamtry-button class="chat-send" variant="ghost" type="submit" aria-label="Илгээх" title="Илгээх">${sendIcon}</hamtry-button>
        </form>
      </section>
    </div>
    <dialog class="chat-meeting-dialog" aria-labelledby="chat-meeting-title">
      <form class="chat-meeting-form">
        <header><h2 id="chat-meeting-title">Уулзалт санал болгох</h2><p>Санал болгосон цагийг чатад илгээнэ.</p></header>
        <div class="chat-meeting-fields">
          <label>Огноо<input name="date" type="date" required></label>
          <label>Орон нутгийн цаг<input name="time" type="time" required></label>
        </div>
        <label>Нэмэлт тайлбар<input name="note" maxlength="240" placeholder="Уулзах газар, жишээ нь"></label>
        <p class="chat-meeting-error" role="alert"></p>
        <footer><button type="button" class="chat-secondary chat-meeting-cancel">Болих</button><button class="chat-primary" type="submit">Санал илгээх</button></footer>
      </form>
    </dialog>
  </section>`
}

export function setupChat(root, listen) {
  const page = root.querySelector('.provider-chat')
  const find = selector => page.querySelector(selector)
  const savedRows = find('.chat-saved-list'), rows = find('.chat-conversation-list')
  const search = find('.chat-search input')
  const list = find('.chat-thread-messages'), form = find('.chat-compose'), input = find('#chat-message-input')
  const empty = find('.chat-empty'), login = find('.chat-login'), header = find('.chat-thread-header')
  const meeting = find('.chat-meeting-dialog'), meetingForm = find('.chat-meeting-form')
  let chats = [], selected, draftListing, pendingListing, pendingThread, userId, ready = false, revision = 0, busy = false
  let socket, reconnectTimer, typingTimer, lastTyping = 0, syncing = false, syncAgain = false
  const live = find('[data-chat-live]'), presence = find('[data-chat-presence]')
  const realtime = (kind, details = {}) => {
    if (selected && !page.hidden && !document.hidden && socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ kind, chatId: selected, ...details }))
  }
  const presenceTimer = setInterval(() => realtime('presence'), 30000)
  listen(document, 'visibilitychange', () => { if (!document.hidden && !page.hidden) { realtime('presence'); void sync() } })
  const closeSocket = () => {
    clearTimeout(reconnectTimer)
    if (socket) { socket.onclose = null; socket.close(); socket = null }
  }
  onCleanup(() => { revision++; closeSocket(); clearInterval(presenceTimer); clearTimeout(typingTimer); meeting.close() })
  const readKey = () => `hamtry-chat-read:${userId}`
  const readTimes = () => { try { return JSON.parse(localStorage.getItem(readKey()) || '{}') } catch { return {} } }
  const markRead = thread => {
    if (!userId || !thread.last_at) return
    try { localStorage.setItem(readKey(), JSON.stringify({ ...readTimes(), [thread.id]: thread.last_at })) } catch { /* Private browsing can disable storage. */ }
  }
  const unreadCount = () => {
    const seen = readTimes()
    return chats.filter(thread => thread.last_sender_id !== userId && thread.last_at > Math.max(seen[thread.id] || 0, thread.read_at || 0)).length
  }

  const status = (message, needsLogin = false) => {
    empty.hidden = !message
    empty.querySelector('p').textContent = message
    login.hidden = !needsLogin
  }
  const resetThread = () => {
    header.hidden = true; form.hidden = true; list.hidden = true
    list.replaceChildren()
  }
  const addMessage = message => {
    const mine = message.sender_id === userId
    const previous = list.lastElementChild?.classList.contains('chat') ? list.lastElementChild : null
    const day = new Date(message.created_at).toDateString()
    if (previous?.dataset.day !== day) {
      const divider = document.createElement('p'); divider.className = 'chat-day'
      divider.textContent = formatDay.format(message.created_at); list.append(divider)
    }
    // Teams шиг: нэг хүний 5 минут дотор дараалсан мессежийг нэг бүлэгт нэгтгэнэ.
    const grouped = previous?.dataset.day === day && previous.dataset.sender === message.sender_id && message.created_at - Number(previous.dataset.at) < 300000
    const row = document.createElement('div')
    row.className = `chat ${mine ? 'chat-end' : 'chat-start'}${grouped ? '' : ' chat-group'}`
    Object.assign(row.dataset, { sender: message.sender_id, at: message.created_at, day })
    const time = document.createElement('time'); time.dateTime = new Date(message.created_at).toISOString()
    time.textContent = formatClock.format(message.created_at)
    // Teams шиг: нэр, цаг бүлгийн эхний card дотор; дараагийнх нь зөвхөн screen reader-т.
    const bubble = document.createElement('div'); bubble.className = 'chat-bubble'
    if (grouped) { time.className = 'sr-only'; bubble.append(time) }
    else {
      const meta = document.createElement('div'); meta.className = 'chat-meta'
      if (!mine) {
        const name = find('[data-chat-name]').textContent
        const avatar = document.createElement('span'); avatar.className = 'chat-message-avatar'; avatar.textContent = initials(name); avatar.setAttribute('aria-hidden', 'true')
        const author = document.createElement('strong'); author.textContent = name
        row.append(avatar); meta.append(author)
      }
      meta.append(time); bubble.append(meta)
    }
    const content = document.createElement('div'); content.className = 'chat-body'
    if (message.meeting_id) {
      content.classList.add('chat-proposal')
      const icon = document.createElement('span'); icon.className = 'chat-proposal-icon'; icon.innerHTML = calendarIcon
      const copy = document.createElement('div')
      const title = document.createElement('strong'); title.textContent = meetingPrefix
      const details = document.createElement('span'); details.textContent = `${formatTime.format(message.starts_at)}${message.note ? ` · ${message.note}` : ''}`
      const state = document.createElement('small')
      state.textContent = message.meeting_status === 'pending' && message.starts_at <= Date.now() ? 'Хугацаа өнгөрсөн'
        : { pending: 'Хариу хүлээж байна', accepted: 'Зөвшөөрсөн', rejected: 'Татгалзсан' }[message.meeting_status]
      copy.append(title, details, state)
      if (message.meeting_status === 'pending' && message.starts_at > Date.now() && message.proposer_id !== userId) {
        const actions = document.createElement('span'); actions.className = 'chat-proposal-actions'
        for (const [decision, label] of [['accepted', 'Зөвшөөрөх'], ['rejected', 'Татгалзах']]) {
          const button = document.createElement('hamtry-button'); button.setAttribute('type', 'button')
          button.setAttribute('variant', decision === 'accepted' ? 'primary' : 'outline'); button.textContent = label
          button.addEventListener('click', async () => {
            for (const control of actions.children) control.disabled = true
            try {
              if (message.meeting_id === 'preview-meeting') { message.meeting_status = decision; await show(preview.id); return }
              await request(`/api/v1/chats/${encodeURIComponent(selected)}/meetings/${encodeURIComponent(message.meeting_id)}/decision`, { method: 'POST', body: { status: decision } })
              await show(selected)
              if (decision === 'accepted') root.dispatchEvent(new Event('hamtry-meetings-changed')); root.dispatchEvent(new Event('hamtry-notifications-changed'))
            } catch (error) { status(error.message); for (const control of actions.children) control.disabled = false }
          })
          actions.append(button)
        }
        copy.append(actions)
      }
      content.append(icon, copy)
    } else if (message.body.startsWith(meetingPrefix + '\n')) {
      const title = document.createElement('strong'); title.textContent = meetingPrefix
      const details = document.createElement('span'); details.textContent = message.body.slice(meetingPrefix.length + 1)
      const icon = document.createElement('span')
      icon.className = 'chat-proposal-icon'; icon.innerHTML = calendarIcon
      const copy = document.createElement('div'); copy.append(title, details)
      content.classList.add('chat-proposal'); content.append(icon, copy)
    } else content.textContent = message.body
    bubble.append(content); row.append(bubble); list.append(row)
  }
  const savedPlaces = () => {
    const ids = new Set(root.state.saved.get())
    return [...new Map([...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()]
      .filter(item => ids.has(item.id)).map(item => [item.id, item])).values()]
  }
  const filterRows = () => {
    const query = search.value.trim().toLocaleLowerCase()
    for (const row of page.querySelectorAll('.chat-conversation')) row.hidden = !row.dataset.search.includes(query)
    const visible = [savedRows, rows].map(target => Boolean(target.querySelector('.chat-conversation:not([hidden])')))
    for (const [index, target] of [savedRows, rows].entries()) target.hidden = target.previousElementSibling.hidden = Boolean(query) && !visible[index]
    find('.chat-search-empty').hidden = !query || visible.some(Boolean)
  }
  const renderRows = (places = savedPlaces()) => {
    const paired = new Set(), seen = userId ? readTimes() : {}
    savedRows.replaceChildren(); rows.replaceChildren()
    const appendRow = (target, place, thread) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'chat-conversation'
      if (thread?.last_sender_id && thread.last_sender_id !== userId && thread.last_at > Math.max(seen[thread.id] || 0, thread.read_at || 0)) button.dataset.unread = ''
      if (thread) button.dataset.chatId = thread.id
      else button.dataset.listingId = place.id
      if ((thread && selected === thread.id) || (!thread && draftListing === place.id)) button.setAttribute('aria-current', 'true')
      // Teams шиг: ярианд хүний нэр + сүүлийн мессеж; чатгүй хадгалсан зарт зарын зураг + нэр.
      const cover = document.createElement(!thread && place.image ? 'img' : 'span')
      cover.className = 'chat-avatar'
      if (!thread && place.image) { cover.src = place.image; cover.alt = ''; cover.loading = 'lazy' }
      else { cover.textContent = initials(thread?.other_name || place.title); cover.setAttribute('aria-hidden', 'true') }
      const copy = document.createElement('span'); copy.className = 'chat-conversation-copy'
      const title = document.createElement('strong'); title.textContent = thread ? thread.other_name : place.title
      const detail = document.createElement('small')
      detail.textContent = !thread ? 'Чат эхлүүлэх'
        : thread.last_message ? `${userId && thread.last_sender_id === userId ? 'Та: ' : ''}${thread.last_message}` : thread.listing_title
      copy.append(title, detail)
      if (thread?.last_at) {
        const when = document.createElement('time'); when.className = 'chat-conversation-time'
        when.dateTime = new Date(thread.last_at).toISOString()
        when.textContent = (new Date(thread.last_at).toDateString() === new Date().toDateString() ? formatClock : formatShortDay).format(thread.last_at)
        copy.append(when)
      }
      button.dataset.search = [title.textContent, detail.textContent, thread?.listing_title, place?.title].filter(Boolean).join(' ').toLocaleLowerCase()
      button.append(cover, copy); target.append(button)
    }
    for (const place of places) {
      const attached = chats.filter(item => item.listing_id === place.id)
      if (!attached.length) appendRow(savedRows, place)
      for (const thread of attached) { paired.add(thread.id); appendRow(savedRows, place, thread) }
    }
    for (const thread of chats) if (!paired.has(thread.id)) appendRow(rows, null, thread)
    if (preview && !chats.length && !places.length) appendRow(rows, null, preview)
    for (const [target, message] of [[savedRows, 'Хадгалсан зар алга.'], [rows, 'Өөр харилцан яриа алга.']]) {
      if (target.childElementCount) continue
      const hint = document.createElement('p'); hint.className = 'chat-list-empty'; hint.textContent = message
      target.append(hint)
    }
    root.querySelector('[data-chat-count-summary]').textContent = unreadCount()
    filterRows()
  }
  listen(search, 'input', filterRows)
  useEffect(() => {
    const places = savedPlaces()
    if (!page.hidden) renderRows(places)
  })

  // Чат хараахан үүсээгүй зар дээр дарахад шууд бичих талбар гаргана; чатыг эхний мессеж илгээхэд үүсгэнэ.
  const listingPlace = id => [...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()].find(item => item.id === id)
  const openDraft = place => {
    revision++; selected = null; draftListing = place.id
    meeting.close(); input.value = ''
    renderRows(); resetThread()
    const name = place.kind === 'roommates' ? place.title.split(',')[0] : place.owner || place.title
    const context = find('[data-chat-context-title]')
    context.textContent = place.title; context.href = `#listing/${encodeURIComponent(place.id)}`
    find('[data-chat-name]').textContent = name
    find('[data-chat-initial]').textContent = initials(name)
    header.hidden = false; list.hidden = false; form.hidden = false
    find('.chat-meeting').hidden = true
    status('Эхний мессежээ бичээрэй.')
    input.focus()
  }
  const show = async id => {
    const thread = chats.find(item => item.id === id) || (id === preview?.id ? preview : null)
    if (!thread) return
    if (selected !== id) { input.value = ''; meeting.close(); presence.textContent = ''; live.hidden = true; clearTimeout(typingTimer) }
    selected = id; draftListing = null
    const current = ++revision
    renderRows(); resetThread(); status('Мессежүүдийг ачаалж байна…')
    const context = find('[data-chat-context-title]')
    context.textContent = thread.listing_title
    context.href = thread === preview ? '#rooms' : `#listing/${encodeURIComponent(thread.listing_id)}`
    find('[data-chat-name]').textContent = thread.other_name
    find('[data-chat-initial]').textContent = initials(thread.other_name)
    try {
      const result = thread === preview ? { data: previewMessages } : await request(`/api/v1/chats/${encodeURIComponent(id)}/messages`)
      if (current !== revision) return
      result.data.forEach(addMessage)
      const loadOlder = before => {
        const button = document.createElement('button')
        button.type = 'button'; button.className = 'chat-secondary chat-older'; button.textContent = 'Өмнөх мессежүүд'
        button.addEventListener('click', async () => {
          button.disabled = true
          try {
            const { data } = await request(`/api/v1/chats/${encodeURIComponent(id)}/messages?before=${encodeURIComponent(before)}`)
            if (current !== revision) return
            const height = list.scrollHeight
            button.remove()
            const existing = [...list.children]
            list.replaceChildren()
            data.forEach(addMessage)
            // Хуучин ба шинэ хэсгийн заагт ижил өдрийн тусгаарлагч давхардахгүй.
            const lastDay = [...list.querySelectorAll('.chat-day')].at(-1)?.textContent
            if (existing[0]?.classList.contains('chat-day') && existing[0].textContent === lastDay) existing.shift()
            existing.forEach(node => list.append(node))
            if (data.length === 100) loadOlder(data[0].id)
            list.scrollTop += list.scrollHeight - height
          } catch (error) { if (current === revision) { status(error.message); button.disabled = false } }
        })
        list.prepend(button)
      }
      if (thread !== preview && result.data.length === 100) loadOlder(result.data[0].id)
      header.hidden = false; form.hidden = thread === preview; list.hidden = false
      find('.chat-meeting').hidden = thread === preview
      status(thread === preview ? 'Жишээ чат: товчийг туршиж болно. Бодит уулзалт үүсэхгүй.' : result.data.length ? '' : 'Эхний мессежээ бичээрэй.')
      if (thread !== preview) {
        markRead(thread); renderRows(); realtime('presence')
        const lastIncoming = result.data.findLast(item => item.sender_id !== userId)
        if (lastIncoming && lastIncoming.created_at > (thread.read_at || 0))
          realtime('read', { messageId: lastIncoming.id })
        const lastOwn = result.data.findLast(item => item.sender_id === userId)
        if (lastOwn && lastOwn.created_at <= thread.peer_read_at) {
          const receipt = document.createElement('p')
          receipt.className = 'chat-live-state'
          receipt.textContent = 'Уншсан'
          list.append(receipt)
        }
      }
      list.scrollTop = list.scrollHeight
    } catch (error) { if (current === revision) status(error.message) }
  }
  const load = async (preferredId = selected) => {
    const current = ++revision
    if (!userId) {
      resetThread(); renderRows()
      if (preview && !savedPlaces().length) { await show(preview.id); return }
      status(ready ? 'Чатлахын тулд нэвтэрнэ үү.' : 'Чатыг бэлдэж байна…', ready); return
    }
    resetThread(); status('Харилцан яриаг ачаалж байна…')
    try {
      const result = await request('/api/v1/chats')
      if (current !== revision) return
      chats = result.data; renderRows()
      const next = chats.find(thread => thread.id === preferredId) || chats[0] || (!savedPlaces().length && preview)
      if (next) await show(next.id)
      else status('Хадгалсан зараасаа сонгоод чат эхлүүлээрэй.')
    } catch (error) { if (current === revision) status(error.message, error.status === 401) }
  }
  const sync = async () => {
    if (!userId) return
    if (syncing) { syncAgain = true; return }
    syncing = true
    const owner = userId
    try {
      const { data } = await request('/api/v1/chats')
      if (userId !== owner) return
      const current = chats.find(thread => thread.id === selected)
      chats = data
      renderRows()
      if (page.hidden) return
      const next = chats.find(thread => thread.id === selected)
      if (next && (next.updated_at !== current?.updated_at || next.peer_read_at !== current?.peer_read_at)) void show(next.id)
      else if (!next && !draftListing && chats.length) void show(chats[0].id)
    } catch { /* The socket reconnects and syncs again on open. */ }
    finally {
      syncing = false
      if (syncAgain) { syncAgain = false; void sync() }
    }
  }
  const connect = () => {
    if (!userId || !ready || socket) return
    const owner = userId
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const connection = new WebSocket(`${protocol}//${location.host}/api/v1/chats/events`)
    socket = connection
    connection.onopen = () => { if (socket === connection) { realtime('presence'); void sync() } }
    connection.onmessage = ({ data }) => {
      if (socket !== connection) return
      if (data === 'changed') {
        void sync()
        root.dispatchEvent(new Event('hamtry-meetings-changed'))
        root.dispatchEvent(new Event('hamtry-notifications-changed'))
        return
      }
      let event
      try { event = JSON.parse(data) } catch { return }
      if (page.hidden || event.chatId !== selected) return
      if (event.kind === 'presence') presence.textContent = event.online ? 'Онлайн' : ''
      if (event.kind === 'typing') {
        live.textContent = 'Бичиж байна…'
        live.hidden = false
        clearTimeout(typingTimer)
        typingTimer = setTimeout(() => { live.hidden = true }, 3500)
      }
    }
    connection.onclose = ({ code }) => {
      if (socket !== connection) return
      socket = null
      if (userId === owner && ready && code !== 1008) reconnectTimer = setTimeout(connect, 3000)
    }
  }
  const start = async listingId => {
    if (!userId) { pendingListing = listingId; root.querySelector('.profile-dialog').showModal(); return }
    pendingListing = null
    const existing = chats.find(thread => thread.listing_id === listingId)
    if (existing) { void show(existing.id); return }
    const place = listingPlace(listingId)
    if (place) { openDraft(place); return }
    const current = ++revision
    resetThread(); status('Чатыг нээж байна…')
    try {
      const result = await request('/api/v1/chats', { method: 'POST', body: { listingId } })
      if (current === revision) await load(result.data.id)
    } catch (error) {
      if (current !== revision) return
      status(error.message)
      if (error.code === 'LIVENESS_REQUIRED') {
        root.querySelector('.profile-dialog').showModal()
        root.querySelector('.account-verification').open = true
      }
    }
  }
  for (const container of [savedRows, rows]) listen(container, 'click', event => {
    const button = event.target.closest('button')
    if (button?.dataset.chatId) void show(button.dataset.chatId)
    else if (button?.dataset.listingId) void start(button.dataset.listingId)
  })
  listen(login, 'click', () => root.querySelector('.profile-dialog').showModal())
  let retryMessage
  const send = async (body, onSuccess, onError) => {
    if (!body || !selected || busy) return
    const threadId = selected, owner = userId
    if (retryMessage?.threadId !== threadId || retryMessage.owner !== owner || retryMessage.body !== body)
      retryMessage = { threadId, owner, body, key: crypto.randomUUID() }
    const idempotencyKey = retryMessage.key
    busy = true
    const controls = [form.querySelector('.chat-send'),meetingForm.querySelector('button[type="submit"]')]
    controls.forEach(button => { button.disabled = true })
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: { body, idempotencyKey } })
      retryMessage = undefined
      if (userId !== owner || page.hidden) return
      const thread = chats.find(item => item.id === threadId)
      if (thread) { thread.last_message = body; thread.last_at = data.created_at; thread.last_sender_id = userId }
      if (selected === threadId) { onSuccess(); await show(threadId) }
      else renderRows()
    } catch (error) { if (userId === owner && !page.hidden && selected === threadId) onError(error.message) }
    finally { busy = false; controls.forEach(button => { button.disabled = false }) }
  }
  listen(input, 'input', () => {
    const now = Date.now()
    if (input.value && now - lastTyping >= 2400) { lastTyping = now; realtime('typing') }
  })
  listen(form, 'submit', async event => {
    event.preventDefault()
    if (draftListing) {
      const body = input.value.trim(), listingId = draftListing
      if (!body || busy) return
      busy = true
      try {
        const result = await request('/api/v1/chats', { method: 'POST', body: { listingId } })
        if (draftListing !== listingId) return
        draftListing = null; selected = result.data.id
        await load(result.data.id)
      } catch (error) { if (draftListing === listingId) status(error.message); return }
      finally { busy = false }
      input.value = body
    }
    void send(input.value.trim(), () => { input.value = '' }, message => status(message))
  })
  listen(find('.chat-meeting'), 'click', () => {
    meetingForm.reset(); find('.chat-meeting-error').textContent = ''
    const today = new Date()
    meetingForm.elements.date.min = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
    meeting.showModal()
  })
  listen(find('.chat-meeting-cancel'), 'click', () => meeting.close())
  listen(meetingForm, 'submit', event => {
    event.preventDefault()
    const fields = new FormData(meetingForm)
    const date = new Date(`${fields.get('date')}T${fields.get('time')}`)
    const feedback = find('.chat-meeting-error')
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      feedback.textContent = 'Ирээдүйн огноо, цаг сонгоно уу.'; return
    }
    const note = fields.get('note').trim()
    feedback.textContent = ''
    if (!selected || busy) return
    const threadId = selected, owner = userId
    busy = true; meetingForm.querySelector('button[type="submit"]').disabled = true
    void request(`/api/v1/chats/${encodeURIComponent(threadId)}/meetings`, { method: 'POST', body: { startsAt: date.getTime(), note } })
      .then(() => { if (owner === userId && selected === threadId) { meeting.close(); void load(threadId) } })
      .catch(error => { if (owner === userId && selected === threadId) feedback.textContent = error.message })
      .finally(() => { busy = false; meetingForm.querySelector('button[type="submit"]').disabled = false })
  })
  return {
    setVisible(visible, connected, nextUser, profileVisible = false, securityVisible = false) {
      const wasProfile = page.classList.contains('is-profile')
      page.classList.toggle('is-profile', profileVisible)
      find('.profile-screen').hidden = !profileVisible || securityVisible
      find('.security-screen').hidden = !securityVisible
      for (const link of page.querySelectorAll('[data-workspace]')) {
        if (link.dataset.workspace === (securityVisible ? 'security' : profileVisible ? 'profile' : 'chat')) link.setAttribute('aria-current','page')
        else link.removeAttribute('aria-current')
      }
      const reconnect = userId !== nextUser || ready !== connected
      const changed = visible === page.hidden || reconnect || profileVisible || wasProfile
      page.hidden = !visible && !profileVisible
      if (!changed) return
      revision++
      if (userId !== nextUser) { retryMessage = undefined; pendingThread = null; chats = []; selected = null; draftListing = null; input.value = ''; meeting.close() }
      userId = nextUser; ready = connected
      if (reconnect) { closeSocket(); connect() }
      if (!visible) { meeting.close(); if (userId) void sync(); return }
      renderRows()
      if (pendingThread && userId) {
        const id = pendingThread
        pendingThread = null
        void load().then(() => show(id))
      } else if (pendingListing && userId) void start(pendingListing)
      else void load()
    },
    openThread(id) {
      pendingListing = null
      if (!page.hidden) { void show(id); return }
      pendingThread = id
      location.hash = 'chat'
    },
    openListing(id) {
      if (!id) return
      pendingListing = id
      if (!page.hidden) void start(id)
    },
  }
}
