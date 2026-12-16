import { notificationCenterMarkup } from '../notification-center.js'
import { meetingPickerMarkup, setupMeetingPicker } from './meeting-picker.js'
import { calendarMarkup, setupWorkspaceCalendar, workspaceIcon } from '../workspace-calendar.js'
import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../../state/api.js'
import { fillContractDocx, getDocument, listDocuments } from '../../state/document-store.js'

const calendarIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>'
const sendIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 12 20 4l-4 16-4-7Z"/><path d="m12 13 8-9"/></svg>'
const chatIcon ='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9h8m-8 3h5"/></svg>'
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
      <nav class="chat-app-rail" aria-label="Модулиуд"><button type="button" class="workspace-toggle" aria-label="Хажуугийн цэсийг дэлгэх" aria-expanded="false">${workspaceIcon('menu')}<span>Миний орон зай</span></button>
        <a href="#profile" data-workspace="profile"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Хувийн мэдээлэл</span></a><a href="#security" data-workspace="security"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg><span>Аюулгүй байдал</span></a><a href="#chat" data-workspace="chat">${chatIcon}<span>Чат</span></a>
      <a href="#calendar" data-workspace="calendar">${calendarIcon}<span>Хуанли</span></a><a href="#dashboard/documents" data-workspace="documents">${workspaceIcon('file')}<span>Гэрээ, баримт бичиг</span></a><a href="#notifications" data-workspace="notifications" aria-label="Мэдэгдэл">${workspaceIcon('bell')}<span>Мэдэгдэл</span><small data-notification-count hidden></small></a>
      </nav>
      ${calendarMarkup()}
      ${notificationCenterMarkup()}
      <section class="profile-screen" aria-label="Миний профайл" hidden><div class="profile-screen-content"></div></section>
      <section class="security-screen" aria-label="Аюулгүй байдал" hidden></section>
      <aside class="chat-conversations" aria-label="Хадгалсан зар ба чат">
        <label class="chat-search">${workspaceIcon('search')}<span class="sr-only">Чат хайх</span><input type="search" placeholder="Хайх" autocomplete="off"></label><div class="chat-list-heading" role="group" aria-label="Чатын жагсаалт"><button type="button" class="chat-messages-toggle" aria-pressed="true">Мессежүүд</button><button type="button" class="chat-requests-toggle" aria-pressed="false">Хүсэлтүүд</button></div>
        <h3 class="chat-section-title">Хадгалсан</h3><div class="chat-saved-list"></div>
        <h3 class="chat-section-title chat-recent-caption" hidden>Мессежүүд</h3><div class="chat-conversation-list"></div>
        <p class="chat-search-empty" hidden>Илэрц алга.</p>
      </aside>
      <section class="chat-thread" aria-label="Харилцан яриа">
        <header class="chat-thread-header" hidden>
          <span class="chat-person-avatar" data-chat-initial aria-hidden="true"></span>
          <div><h2 data-chat-name></h2><a data-chat-context-title></a><small data-chat-presence></small></div>
        </header>
        <section class="chat-request" aria-label="Чатын хүсэлт" hidden></section>
        <div class="chat-thread-messages" role="log" aria-live="polite" hidden></div>
        <div class="chat-empty" role="status"><span aria-hidden="true">${chatIcon}</span><p></p><hamtry-button class="chat-login" variant="outline" type="button" hidden>Нэвтрэх</hamtry-button></div>
        <small class="chat-live-state" data-chat-live aria-live="polite" hidden></small>
        <form class="chat-compose" hidden>
          <button class="chat-more chat-tool" type="button" aria-label="Нэмэлт үйлдэл" aria-expanded="false" aria-controls="chat-tools-menu">${workspaceIcon('burger')}</button>
          <div id="chat-tools-menu" class="chat-tools-menu" hidden>
            <button type="button" data-chat-action="file">${workspaceIcon('file')}<span>Файл</span></button>
            <hamtry-button type="button" variant="ghost" data-chat-action="contract">${workspaceIcon('contract')}<span>Гэрээ харах</span></hamtry-button>
            <button type="button" data-chat-action="listing">${workspaceIcon('info')}<span>Зарын мэдээлэл</span></button>
          </div>
          <input class="chat-file-input" type="file" accept=".pdf,.txt,.doc,.docx" hidden>
          <div class="chat-composer-content"><div class="chat-attachment-preview" hidden></div><textarea aria-label="Мессеж бичих" id="chat-message-input" name="message" rows="1" maxlength="1000" placeholder="Мессеж бичих…" required></textarea></div>
          <input class="chat-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
          <button class="chat-attach chat-tool" type="button" aria-label="Зураг нэмэх" title="Зураг нэмэх">${workspaceIcon('image')}</button>
          <hamtry-button class="chat-meeting" variant="ghost" type="button" aria-label="Уулзалт товлох" title="Уулзалт товлох">${calendarIcon}</hamtry-button>
          <hamtry-button class="chat-send" variant="ghost" type="submit" aria-label="Илгээх" title="Илгээх">${sendIcon}</hamtry-button>
        </form>
      </section>
    </div>
    <hamtry-dialog class="chat-contract-dialog" heading="Гэрээний загвар сонгох">
      <div class="chat-contract-picker">
        <div class="chat-contract-files" aria-label="Миний баримт бичгүүд"></div>
        <p class="chat-contract-feedback" role="status"></p>
        <hamtry-button type="button" variant="outline" data-contract-local>Компьютероос DOCX сонгох</hamtry-button>
        <input class="chat-contract-input" type="file" accept=".docx" hidden>
      </div>
      <div class="chat-contract-preview" hidden>
        <iframe title="Бөглөсөн гэрээ" sandbox="allow-same-origin"></iframe>
        <p class="chat-contract-missing" role="status"></p>
        <div class="chat-contract-actions">
          <hamtry-button type="button" variant="outline" data-contract-sign>Гарын үсэг зурах</hamtry-button>
          <hamtry-button type="button" data-contract-print disabled>PDF хадгалах</hamtry-button>
        </div>
      </div>
    </hamtry-dialog>
    <hamtry-dialog class="chat-contract-signature" heading="Гарын үсэг зурах">
      <canvas width="600" height="200" aria-label="Гарын үсэг зурах талбар"></canvas>
      <p class="chat-signature-feedback" role="alert" hidden></p>
      <hamtry-button type="button" variant="ghost" data-contract-clear>Арилгах</hamtry-button>
      <hamtry-button type="button" data-contract-apply disabled>Гэрээнд нэмэх</hamtry-button>
    </hamtry-dialog>
    <dialog class="chat-meeting-dialog" aria-labelledby="chat-meeting-title">
      <form class="chat-meeting-form">
        <header><h2 id="chat-meeting-title">Уулзалт санал болгох</h2><p>Санал болгосон цагийг чатад илгээнэ.</p></header>
        ${meetingPickerMarkup()}
        <label>Байршил (заавал биш)<input name="note" maxlength="200" placeholder="Жишээ: Байрны үүдэнд"></label>
        <p class="chat-meeting-error" role="alert"></p>
        <footer><button type="button" class="chat-secondary chat-meeting-cancel">Болих</button><button class="chat-primary" type="submit">Санал илгээх</button></footer>
      </form>
    </dialog>
  </section>`
}

export function setupChat(root, listen) {
  setupWorkspaceCalendar(root)
  const page = root.querySelector('.provider-chat')
  const find = selector => page.querySelector(selector)
  const savedRows = find('.chat-saved-list'), rows = find('.chat-conversation-list')
  const search = find('.chat-search input'), requestToggle = find('.chat-requests-toggle')
  const messagesToggle = find('.chat-messages-toggle')
  let requestOnly = false
  const list = find('.chat-thread-messages'), form = find('.chat-compose'), input = find('#chat-message-input')
  const empty = find('.chat-empty'), login = find('.chat-login'), header = find('.chat-thread-header')
  const meeting = find('.chat-meeting-dialog'), meetingForm = find('.chat-meeting-form')
  const datePicker = setupMeetingPicker(meetingForm, listen)
  let chats = [], selected, draftListing, pendingListing, pendingThread, userId, ready = false, revision = 0, busy = false
  const messageCache = new Map()
  let outgoing
  const cacheMessages = (id, messages) => {
    messageCache.delete(id)
    messageCache.set(id, messages)
    if (messageCache.size > 12) messageCache.delete(messageCache.keys().next().value)
  }
  let socket, reconnectTimer, typingTimer, lastTyping = 0, syncing = false, syncAgain = false
  const live = find('[data-chat-live]'), presence = find('[data-chat-presence]')
  const consent = new Map(), drafts = new Map(), photoUrls = new Set()
  const restoreConsent=()=>{
    consent.clear()
    try{for(const [id,value] of Object.entries(JSON.parse(sessionStorage.getItem(`hamtry-chat-consent:${userId || 'preview'}`)||'{}')))if(['pending','private','shared'].includes(value))consent.set(id,value)}catch{ /* Табын хадгалалт боломжгүй үед санах ойг ашиглана. */ }
  }
  const setConsent=(id,value)=>{
    consent.set(id,value)
    try{sessionStorage.setItem(`hamtry-chat-consent:${userId || 'preview'}`,JSON.stringify(Object.fromEntries(consent)))}catch{ /* UI сонголт одоогийн нээлттэй хуудсанд үлдэнэ. */ }
  }
  restoreConsent()

  let previewEntries = previewMessages.map(message=>({...message}))
  const gate = find('.chat-request'), rail = find('.chat-app-rail'), toggle = find('.workspace-toggle')
  // Өрөөтэй, хамтрагч хайж буй тал нь owner; өрөө хайгч нь seeker.
  // Эзэмшигч өрөө хайгчийн нэрийг шууд харна. Эсрэг чиглэлд зөвшөөрөл хэрэгтэй.
  const isRoommateSeeker = thread => thread === preview || Boolean(userId && thread?.owner_id === userId)
  const consentFor = id => consent.get(id) || (chats.find(thread=>thread.id===id)?.identity_shared === true ? 'shared' : 'pending')
  const sharedIdentity = thread => isRoommateSeeker(thread) || thread?.identity_shared === true
  const displayName = thread => sharedIdentity(thread) ? thread.other_name : 'Нууцлалтай хэрэглэгч'
  const photoPreview = find('.chat-attachment-preview')
  const clearAttachment = () => { photoPreview.replaceChildren();photoPreview.hidden=true;input.required=true }
  listen(toggle,'click',()=>{const expanded=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(expanded));rail.classList.toggle('is-expanded',expanded)})
  for(const link of rail.querySelectorAll('a')){link.setAttribute('aria-label',link.textContent.trim());link.title=link.textContent.trim();listen(link,'click',()=>{rail.classList.remove('is-expanded');toggle.setAttribute('aria-expanded','false')})}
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
  onCleanup(() => { revision++; closeSocket(); clearInterval(presenceTimer); clearTimeout(typingTimer); meeting.close(); photoUrls.forEach(url=>URL.revokeObjectURL(url)) })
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
    empty.classList.toggle('is-thread-status',!header.hidden)
    empty.querySelector('p').textContent = message
    login.hidden = !needsLogin
  }
  const resetThread = () => {
    header.hidden = true; form.hidden = true; list.hidden = true;gate.hidden=true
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
    const bubble = document.createElement('div'); bubble.className = 'chat-bubble'
    const content = document.createElement('div'); content.className = 'chat-body'
    if (message.meeting_id) {
      content.classList.add('chat-proposal')
      const icon = document.createElement('span'); icon.className = 'chat-proposal-icon'; icon.innerHTML = calendarIcon
      const copy = document.createElement('div')
      const title = document.createElement('strong'); title.textContent = meetingPrefix
      const date = new Date(message.starts_at)
      const details = document.createElement('div'); details.className='chat-meeting-details'
      const day=document.createElement('time');day.dateTime=date.toISOString();day.textContent=`${date.getMonth()+1}-р сарын ${date.getDate()} · ${formatClock.format(message.starts_at)}`
      details.append(day)
      if(message.note){const place=document.createElement('span');place.className='chat-meeting-place';place.innerHTML=workspaceIcon('pin');const text=document.createElement('span');text.textContent=message.note;place.append(text);details.append(place)}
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
              if (selected === preview?.id) {
                message.meeting_status = decision
                if(decision === 'accepted')root.dispatchEvent(new CustomEvent('hamtry-calendar-preview',{detail:{id:message.meeting_id,chat_id:preview.id,starts_at:message.starts_at,note:message.note,listing_title:preview.listing_title}}))
                await show(preview.id); return
              }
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
    } else if(message.fileName){
      content.classList.add('chat-file-message');content.innerHTML=workspaceIcon('file')
      const name=document.createElement('strong');name.textContent=message.fileName
      const caption=document.createElement('p');caption.textContent=message.body
      const note=document.createElement('small');note.textContent='Файлын UI урьдчилсан харагдац · энэ төхөөрөмж дээр'
      content.append(name,caption,note)
    } else if(message.photoUrl){
      const photo=document.createElement('img');photo.src=message.photoUrl;photo.alt='Чатад нэмсэн зураг';photo.className='chat-message-photo'
      const caption=document.createElement('p');caption.textContent=message.body || ''
      const note=document.createElement('small');note.textContent='Зургийн UI урьдчилсан харагдац · энэ төхөөрөмж дээр'
      content.append(photo,caption,note)
    } else if (message.body.startsWith(meetingPrefix + '\n')) {
      const title = document.createElement('strong'); title.textContent = meetingPrefix
      const details = document.createElement('span'); details.textContent = message.body.slice(meetingPrefix.length + 1)
      const icon = document.createElement('span')
      icon.className = 'chat-proposal-icon'; icon.innerHTML = calendarIcon
      const copy = document.createElement('div'); copy.append(title, details)
      content.classList.add('chat-proposal'); content.append(icon, copy)
    } else content.textContent = message.body
    bubble.append(content)
    if (message.pending) {
      const pending = document.createElement('small')
      pending.className = 'chat-delivery-pending'
      pending.textContent = 'Илгээж байна…'
      bubble.append(pending)
    }
    if(message.body){
      const copy=document.createElement('button');copy.type='button';copy.className='chat-copy';copy.textContent='Хуулах';copy.setAttribute('aria-label','Мессеж хуулах')
      copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(message.body);copy.textContent='Хууллаа'}catch{status('Мессежийг сонгоод хуулна уу.')}})
      bubble.append(copy)
    }
    row.append(bubble); list.append(row)
  }
  const savedPlaces = () => {
    const ids = new Set(root.state.saved.get())
    return [...new Map([...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()]
      .filter(item => ids.has(item.id)).map(item => [item.id, item])).values()]
  }
  const filterRows = () => {
    const query = search.value.trim().toLocaleLowerCase()
    for (const row of page.querySelectorAll('.chat-conversation')) row.hidden = !row.dataset.search.includes(query) || (requestOnly ? row.dataset.pending!=='true' : row.dataset.declined==='true')
    const visible = [savedRows, rows].map(target => Boolean(target.querySelector('.chat-conversation:not([hidden])')))
    savedRows.hidden = savedRows.previousElementSibling.hidden = !visible[0]
    rows.hidden = Boolean(query || requestOnly) && !visible[1];rows.previousElementSibling.hidden=true
    find('.chat-search-empty').textContent=requestOnly?'Чатын хүсэлт алга.':'Илэрц алга.'
    find('.chat-search-empty').hidden = !(query || requestOnly) || visible.some(Boolean)
  }
  const selectRequests = active => {
    requestOnly = active
    messagesToggle.setAttribute('aria-pressed', String(!active))
    requestToggle.setAttribute('aria-pressed', String(active))
    filterRows()
  }
  const renderRows = (places = savedPlaces()) => {
    const paired = new Set(), seen = userId ? readTimes() : {}
    savedRows.replaceChildren(); rows.replaceChildren()
    const appendRow = (target, place, thread) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'chat-conversation'
      if (thread?.last_sender_id && thread.last_sender_id !== userId && thread.last_at > Math.max(seen[thread.id] || 0, thread.read_at || 0)) button.dataset.unread = ''
      button.dataset.pending=String(Boolean(thread && isRoommateSeeker(thread) && ['pending','private'].includes(consentFor(thread.id))))
      button.dataset.declined=String(Boolean(thread && consentFor(thread.id)==='private'))
      if (thread) button.dataset.chatId = thread.id
      else button.dataset.listingId = place.id
      if ((thread && selected === thread.id) || (!thread && draftListing === place.id)) button.setAttribute('aria-current', 'true')
      // Teams шиг: ярианд хүний нэр + сүүлийн мессеж; чатгүй хадгалсан зарт зарын зураг + нэр.
      const cover = document.createElement(!thread && place.image ? 'img' : 'span')
      cover.className = 'chat-avatar'
      if (!thread && place.image) { cover.src = place.image; cover.alt = ''; cover.loading = 'lazy' }
      else { cover.textContent = initials(thread ? displayName(thread) : place.title); cover.setAttribute('aria-hidden', 'true') }
      const copy = document.createElement('span'); copy.className = 'chat-conversation-copy'
      const title = document.createElement('strong'); title.textContent = thread ? displayName(thread) : place.title
      const detail = document.createElement('small')
      detail.textContent = !thread ? 'Чат эхлүүлэх'
        : thread.last_message ? `${userId && thread.last_sender_id === userId ? 'Та: ' : ''}${thread.last_message}` : thread.listing_title
      copy.append(title, detail)
      if (thread?.last_at) {
        const when = document.createElement('time'); when.className = 'chat-conversation-time'
        when.dateTime = new Date(thread.last_at).toISOString()
        when.textContent = new Date(thread.last_at).toDateString() === new Date().toDateString() ? 'Өнөөдөр' : formatShortDay.format(thread.last_at)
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
  listen(messagesToggle, 'click', () => selectRequests(false))
  listen(requestToggle, 'click', () => selectRequests(true))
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
  const confirmRead = (thread, messages) => {
    markRead(thread); renderRows(); realtime('presence')
    const incoming = messages.findLast(item => item.sender_id !== userId)
    if (incoming && incoming.created_at > (thread.read_at || 0)) realtime('read', { messageId: incoming.id })
  }
  const renderThread = (thread, messages, current) => {
    const id = thread.id
    const context = find('[data-chat-context-title]')
    list.replaceChildren()
    const listingCard=document.createElement('a');listingCard.className='chat-listing-context';listingCard.href=context.href
    listingCard.innerHTML=workspaceIcon('image')+'<div><small>Сонирхож буй зар</small><strong></strong><span>Зарын дэлгэрэнгүй →</span></div>'
    listingCard.querySelector('strong').textContent=thread.listing_title
    list.append(listingCard)
    messages.forEach(addMessage)
    for(const message of drafts.get(id) || [])addMessage(message)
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
    if (thread !== preview && messages.length === 100) loadOlder(messages[0].id)
    header.hidden = false; form.hidden = false; list.hidden = false
    find('.chat-meeting').hidden = false
    gate.replaceChildren();gate.hidden=false
    const stage=consentFor(id), copy=document.createElement('div'), title=document.createElement('strong'), detail=document.createElement('p'), actions=document.createElement('div')
    actions.className='chat-request-actions'
    if(isRoommateSeeker(thread)){
      title.textContent=stage==='pending'?'Хувийн мэдээллээ хуваалцах уу?':'Татгалзсан хүсэлт'
      detail.textContent=stage==='pending'?'(Профайл зураг, нэр)':'Хүсэлтүүдэд хадгалсан. Хүсвэл дахин нээж болно.'
      if(stage==='pending')for(const [value,label,path] of [
        ['shared','Хувийн мэдээллээ хуваалцах','<path d="m5 12 4 4L19 6"/>'],
        ['private','Хувийн мэдээллээ хуваалцахгүй','<path d="m6 6 12 12M18 6 6 18"/>'],
      ]){
        const button=document.createElement('button');button.type='button';button.className='chat-consent-icon '+(value==='shared'?'is-approve':'is-decline')
        button.setAttribute('aria-label',label);button.title=label
        button.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
        button.addEventListener('click',()=>{setConsent(id,value);selectRequests(value==='private');void show(id)})
        actions.append(button)
      }
      if(stage==='private'){
        const reopen=document.createElement('button');reopen.type='button';reopen.className='chat-secondary';reopen.textContent='Дахин нээх'
        reopen.addEventListener('click',()=>{setConsent(id,'pending');void show(id)})
        actions.append(reopen)
      }
    }else{
      title.textContent=sharedIdentity(thread)?'Хувийн мэдээллээ хуваалцсан':'Хувийн мэдээлэл нууц байна'
      detail.textContent=sharedIdentity(thread)?'Харилцагч нэр, профайл зургаа танд харуулахыг зөвшөөрсөн.':'Харилцагч зөвшөөрсний дараа нэр, профайл зураг нь харагдана.'
    }
    if(stage==='shared' || (!isRoommateSeeker(thread) && sharedIdentity(thread)))gate.hidden=true
    else{copy.append(title,detail);gate.append(copy,actions)}
    status(thread === preview ? 'UI урьдчилсан харагдац · бодит мессеж илгээхгүй.' : messages.length ? '' : 'Эхний мессежээ бичээрэй.')
    if (thread !== preview) {
      const lastOwn = messages.findLast(item => item.sender_id === userId)
      if (lastOwn && lastOwn.created_at <= thread.peer_read_at) {
        const receipt = document.createElement('p')
        receipt.className = 'chat-live-state'
        receipt.textContent = 'Уншсан'
        list.append(receipt)
      }
    }
    if (outgoing?.threadId === id && outgoing.owner === userId) addMessage(outgoing.message)
    list.scrollTop = list.scrollHeight
  }
  const show = async id => {
    const thread = chats.find(item => item.id === id) || (id === preview?.id ? preview : null)
    if (!thread) return
    if (selected !== id) { input.value = ''; meeting.close(); presence.textContent = ''; live.hidden = true; clearTimeout(typingTimer) }
    selected = id; draftListing = null
    const current = ++revision
    renderRows()
    const context = find('[data-chat-context-title]')
    context.textContent = thread.listing_title
    context.href = thread === preview ? '#rooms' : `#listing/${encodeURIComponent(thread.listing_id)}`
    find('[data-chat-name]').textContent = displayName(thread)
    find('[data-chat-initial]').textContent = initials(displayName(thread))
    const cached = thread === preview ? previewEntries : messageCache.get(id)
    if (cached) renderThread(thread, cached, current)
    else { resetThread(); status('Мессежүүдийг ачаалж байна…') }
    if (thread === preview) return
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(id)}/messages`)
      if (current !== revision || messageCache.get(id) !== cached || outgoing?.threadId === id) return
      cacheMessages(id, data)
      if (!cached || JSON.stringify(cached) !== JSON.stringify(data)) renderThread(thread, data, current)
      confirmRead(thread, data)
    } catch (error) {
      if (current !== revision) return
      if ([401, 403, 404].includes(error.status)) {
        messageCache.delete(id)
        resetThread()
      }
      status(error.message, error.status === 401)
    }
  }
  const load = async (preferredId = selected) => {
    const current = ++revision
    if (!userId) {
      resetThread(); renderRows()
      if (preview && !savedPlaces().length) { await show(preview.id); return }
      status(ready ? 'Чатлахын тулд нэвтэрнэ үү.' : 'Чатыг бэлдэж байна…', ready); return
    }
    if (!chats.length) { resetThread(); status('Харилцан яриаг ачаалж байна…') }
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
      if (page.hidden || page.classList.contains('is-profile')) {
        const thread = chats.find(item => item.id === selected) || chats[0]
        if (thread && !messageCache.has(thread.id)) {
          const { data: messages } = await request(`/api/v1/chats/${encodeURIComponent(thread.id)}/messages`)
          if (userId === owner && !messageCache.has(thread.id)) cacheMessages(thread.id, messages)
        }
        return
      }
      const next = chats.find(thread => thread.id === selected)
      if (next && (next.updated_at !== current?.updated_at || next.peer_read_at !== current?.peer_read_at)) void show(next.id)
      else if (!next && !draftListing) {
        if (selected) messageCache.delete(selected)
        if (chats.length) void show(chats[0].id)
        else { revision++; selected = null; resetThread(); status('Хадгалсан зараасаа сонгоод чат эхлүүлээрэй.') }
      }
    } catch (error) {
      if (owner === userId && [401, 403].includes(error.status)) {
        revision++; messageCache.clear(); chats = []; selected = null
        resetThread(); renderRows(); status(error.message, error.status === 401)
      }
    }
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
    if(selected === preview?.id){
      previewEntries.push({id:crypto.randomUUID(),sender_id:userId,body,created_at:Date.now()});onSuccess();await show(selected);return
    }
    busy = true
    const controls = [form.querySelector('.chat-send'),meetingForm.querySelector('button[type="submit"]')]
    controls.forEach(button => { button.disabled = true })
    const pending = { threadId, owner, message: { id: idempotencyKey, sender_id: owner, body, created_at: Date.now(), pending: true } }
    outgoing = pending
    if (selected === threadId && !list.hidden) {
      status('')
      addMessage(pending.message)
      list.scrollTop = list.scrollHeight
    }
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: { body, idempotencyKey } })
      if (userId !== owner || outgoing !== pending) return
      outgoing = undefined; retryMessage = undefined
      const messages = [...(messageCache.get(threadId) || []).filter(message => message.id !== data.id), data]
        .sort((a, b) => a.created_at - b.created_at || (a.id > b.id ? 1 : -1)).slice(-100)
      cacheMessages(threadId, messages)
      const thread = chats.find(item => item.id === threadId)
      if (thread) { thread.last_message = body; thread.last_at = data.created_at; thread.last_sender_id = userId }
      if (thread && selected === threadId && !page.hidden && !page.classList.contains('is-profile')) {
        renderThread(thread, messages, ++revision)
        onSuccess()
      }
      renderRows()
    } catch (error) {
      if (outgoing !== pending) return
      outgoing = undefined
      if (userId === owner && !page.hidden && selected === threadId && !page.classList.contains('is-profile')) {
        const thread = chats.find(item => item.id === threadId)
        if (thread) renderThread(thread, messageCache.get(threadId) || [], ++revision)
        onError(error.message)
      }
    } finally { busy = false; controls.forEach(button => { button.disabled = false }) }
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
    const body = input.value.trim()
    if (!body || !selected || busy) return
    input.value = ''
    void send(body, () => {}, message => {
      if (!input.value) input.value = body
      status(message)
    })
  })
  listen(input,'keydown',event=>{if(event.key==='Enter' && !event.shiftKey && !event.isComposing){event.preventDefault();form.requestSubmit()}})
  listen(find('.chat-attach'),'click',()=>find('.chat-photo-input').click())
  listen(find('.chat-photo-input'),'change',()=>{
    const file=find('.chat-photo-input').files[0];find('.chat-photo-input').value=''
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>8*1024*1024){status('8 MB хүртэлх JPEG, PNG эсвэл WebP зураг сонгоно уу.');return}
    const url=URL.createObjectURL(file);photoUrls.add(url);input.required=false
    const image=document.createElement('img');image.src=url;image.alt='Илгээх зургийн урьдчилсан харагдац'
    const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Зургийг хасах');remove.addEventListener('click',clearAttachment)
    photoPreview.replaceChildren(image,remove);photoPreview.hidden=false;input.focus()
  })
  const tools=find('.chat-tools-menu'), more=find('.chat-more')
  const contractInput = find('.chat-contract-input')
  const contractDialog = find('.chat-contract-dialog'), contractList = find('.chat-contract-files')
  const contractFeedback = find('.chat-contract-feedback')
  const contractPicker = find('.chat-contract-picker'), contractPreview = find('.chat-contract-preview')
  const contractFrame = contractPreview.querySelector('iframe'), contractPrint = find('[data-contract-print]')
  const contractMissing = find('.chat-contract-missing')
  const signatureDialog = find('.chat-contract-signature')
  const signatureCanvas = signatureDialog.querySelector('canvas')
  const signatureFeedback = signatureDialog.querySelector('.chat-signature-feedback')
  const ink = signatureCanvas.getContext('2d')
  const applySignature = find('[data-contract-apply]')
  const clearSignature = () => {
    ink.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height)
    signatureFeedback.hidden = true
    applySignature.disabled = true
  }
  let contractThread, preparingContract = false
  const currentContract = context => Boolean(
    context && contractThread === context && contractDialog.open && !page.hidden &&
    selected === context.id && userId === context.userId && root.state.user.get()?.id === userId,
  )
  const showContracts = async () => {
    if (preparingContract) return
    const thread = chats.find(item => item.id === selected)
    if (!thread || !userId) {
      status('Гэрээ бэлдэхийн тулд харилцан яриагаа нээнэ үү.')
      return
    }
    const context = contractThread = { id: thread.id, userId }
    contractList.replaceChildren()
    contractFeedback.textContent = 'Баримт бичгүүдийг ачаалж байна…'
    contractDialog.showModal()
    try {
      const documents = await listDocuments(context.userId)
      if (!currentContract(context)) return
      for (const record of documents) {
        const button = document.createElement('hamtry-button')
        button.setAttribute('type', 'button')
        button.setAttribute('variant', 'outline')
        button.dataset.contractId = record.id
        button.textContent = record.local ? `${record.name} · Энэ хөтөч дээр` : record.name
        contractList.append(button)
      }
      contractFeedback.textContent = documents.length ? '' : 'Хадгалсан баримт бичиг алга.'
    } catch (error) {
      if (currentContract(context)) contractFeedback.textContent = error.message
    }
  }
  const closeTools=()=>{tools.hidden=true;more.setAttribute('aria-expanded','false')}
  listen(more,'click',()=>{tools.hidden=!tools.hidden;more.setAttribute('aria-expanded',String(!tools.hidden))})
  listen(page,'click',event=>{if(!tools.contains(event.target) && !more.contains(event.target))closeTools()})
  listen(page,'keydown',event=>{if(event.key==='Escape' && !tools.hidden){closeTools();more.focus()}})
  listen(tools,'click',event=>{
    const action=event.target.closest('[data-chat-action]')?.dataset.chatAction
    if(!action)return
    closeTools()
    if(action==='contract')void showContracts()
    else if(action==='file')find('.chat-file-input').click()
    else find('[data-chat-context-title]').click()
  })
  const prepareContract = async (selection) => {
    const context = contractThread
    if (preparingContract || !currentContract(context)) return
    const thread = chats.find(item => item.id === selected)
    const account = root.state.user.get()
    if (!thread || account?.id !== userId) {
      contractFeedback.textContent = 'Гэрээ бөглөхийн тулд харилцан яриагаа нээнэ үү.'
      return
    }
    const isOwner = thread.owner_id === userId
    const mayShowOtherName = sharedIdentity(thread)
    const otherName = mayShowOtherName ? thread.other_name : undefined
    const owner = isOwner ? account.name : otherName
    const tenant = isOwner ? otherName : account.name
    preparingContract = true
    contractFeedback.textContent = 'Гэрээг бөглөж байна…'
    const buttons = [...contractDialog.querySelectorAll('hamtry-button')]
    for (const button of buttons) button.disabled = true
    try {
      const saved = typeof selection === 'string' ? await getDocument(selection, context.userId) : null
      if (!currentContract(context)) return
      if (typeof selection === 'string' && !saved) throw new Error('Баримт бичиг олдсонгүй.')
      const file = saved ? new File([saved.buffer], saved.name) : selection
      const listing = listingPlace(thread.listing_id)
      const signatureMarkers = { owner: 'HAMTRY_OWNER_SIGNATURE', tenant: 'HAMTRY_TENANT_SIGNATURE' }
      const { blob, missing } = await fillContractDocx(file, {
        'owner.name': owner, 'tenant.name': tenant, 'listing.title': thread.listing_title, name: tenant,
        'owner.signature': signatureMarkers.owner, 'tenant.signature': signatureMarkers.tenant,
        'listing.address': listing?.address || '',
        'rent.amount': listing?.price == null ? '' : String(listing.price),
        'deposit.amount': listing?.depositAmount == null ? '' : String(listing.depositAmount),
      })
      const { docxToPrintHtml, pdfFilename } = await import('../../state/document-pdf.js')
      let html = await docxToPrintHtml(await blob.arrayBuffer(), {}, { signatureSlots: true })
      for (const [role, marker] of Object.entries(signatureMarkers)) {
        html = html.replace(new RegExp(`${marker}(?:_W(\\d{2,3}))?`, 'g'), (_, width = '220') =>
          `<span data-signature-role="${role}" data-signature-width="${width}">____________________</span>`)
      }
      const currentThread = chats.find(item => item.id === selected)
      if (!currentContract(context) || !currentThread) return
      if (mayShowOtherName && !sharedIdentity(currentThread)) {
        contractFeedback.textContent = 'Харилцагчийн мэдээлэл өөрчлөгдсөн байна. Гэрээг дахин сонгоно уу.'
        return
      }
      contractPrint.disabled = true
      contractMissing.textContent = missing.length ? `Мэдээлэл дутуу ${missing.length} талбарыг undefined гэж харуулав.` : ''
      const filename = pdfFilename(file.name).replace(/\.pdf$/i, '')
      const title = document.createElement('title')
      title.textContent = filename
      contractFrame.srcdoc = html.replace('<head>', `<head>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:">
        ${title.outerHTML}`)
      contractPicker.hidden = true
      contractPreview.hidden = false
    } catch (error) {
      if (currentContract(context)) contractFeedback.textContent = error.message
    } finally {
      preparingContract = false
      for (const button of buttons) if (button !== contractPrint) button.disabled = false
    }
  }
  listen(contractFrame, 'load', () => {
    if (!contractPreview.hidden && contractFrame.hasAttribute('srcdoc')) {
      contractPrint.disabled = false
      contractPrint.focus()
    }
  })
  listen(contractPrint, 'click', async () => {
    const context = contractThread
    if (!currentContract(context) || contractPrint.disabled) return
    const preview = contractFrame.contentDocument
    contractPrint.disabled = true
    contractPrint.textContent = 'PDF бэлдэж байна…'
    try {
      const { renderContractPdf, pdfFilename } = await import('../../state/document-pdf.js')
      const pdf = await renderContractPdf(preview)
      if (!currentContract(context) || contractFrame.contentDocument !== preview) return
      const url = URL.createObjectURL(pdf)
      const link = document.createElement('a')
      link.href = url
      link.download = pdfFilename(preview.title || 'Гэрээ')
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      contractPrint.dispatchEvent(new Event('hamtry-contract-pdf-saved', { bubbles: true }))
    } catch (error) {
      if (currentContract(context)) contractMissing.textContent = error.message || 'PDF үүсгэж чадсангүй.'
    } finally {
      contractPrint.textContent = 'PDF хадгалах'
      if (currentContract(context)) contractPrint.disabled = false
    }
  })
  listen(find('[data-contract-sign]'), 'click', () => {
    clearSignature()
    signatureDialog.showModal()
  })
  listen(find('[data-contract-clear]'), 'click', clearSignature)
  for (const eventName of ['pointerdown', 'pointermove']) {
    listen(signatureCanvas, eventName, event => {
      const bounds = signatureCanvas.getBoundingClientRect()
      const x = (event.clientX - bounds.left) * signatureCanvas.width / bounds.width
      const y = (event.clientY - bounds.top) * signatureCanvas.height / bounds.height
      if (eventName === 'pointerdown') {
        signatureCanvas.setPointerCapture(event.pointerId)
        ink.beginPath()
        ink.moveTo(x, y)
        ink.lineWidth = 4
        ink.lineCap = 'round'
        ink.lineTo(x + .1, y)
        applySignature.disabled = false
      } else if (signatureCanvas.hasPointerCapture(event.pointerId)) ink.lineTo(x, y)
      else return
      ink.stroke()
    })
  }
  listen(applySignature, 'click', () => {
    if (!currentContract(contractThread)) return
    const preview = contractFrame.contentDocument
    const thread = chats.find(item => item.id === selected)
    const role = thread?.owner_id === userId ? 'owner' : 'tenant'
    const slot = preview?.querySelector(`[data-signature-role="${role}"]`)
    if (!slot) {
      signatureFeedback.textContent = 'Таны гарын үсгийн хүрээ олдсонгүй. Гэрээний editor дээр өөрийн талын хүрээг оруулаад дахин нээнэ үү.'
      signatureFeedback.hidden = false
      return
    }
    const signature = preview.createElement('img')
    signature.alt = `Гарын үсэг · ${root.state.user.get().name}`
    signature.style.maxWidth = '100%'
    signature.src = signatureCanvas.toDataURL('image/png')
    if (slot.tagName === 'IMG') {
      slot.src = signature.src
      slot.alt = signature.alt
      signatureDialog.close()
      return
    }
    signature.width = Number(slot.dataset.signatureWidth || 220)
    slot.replaceChildren(signature)
    signatureDialog.close()
  })
  listen(contractDialog, 'hamtry-dialog-close', () => {
    contractThread = undefined
    contractList.replaceChildren()
    contractPreview.hidden = true
    signatureDialog.close()
    contractPicker.hidden = false
    contractFrame.removeAttribute('srcdoc')
    contractPrint.disabled = true
  })
  listen(contractList, 'click', event => {
    const id = event.target.closest('[data-contract-id]')?.dataset.contractId
    if (id) void prepareContract(id)
  })
  listen(find('[data-contract-local]'), 'click', () => contractInput.click())
  listen(contractInput, 'change', () => {
    const file = contractInput.files[0]
    contractInput.value = ''
    if (file) void prepareContract(file)
  })
  listen(find('.chat-file-input'),'change',()=>{
    const file=find('.chat-file-input').files[0];find('.chat-file-input').value=''
    if(!file)return
    if(!/\.(pdf|txt|docx?)$/i.test(file.name) || file.size>8*1024*1024){status('8 MB хүртэлх PDF, Word эсвэл текст файл сонгоно уу.');return}
    input.required=false
    const name=document.createElement('span');name.className='chat-selected-file';name.innerHTML=workspaceIcon('file');const text=document.createElement('span');text.textContent=file.name;name.append(text)
    const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Файлыг хасах');remove.addEventListener('click',clearAttachment)
    photoPreview.replaceChildren(name,remove);photoPreview.hidden=false;input.focus()
  })
  listen(root,'hamtry-open-calendar-chat',event=>{if(event.detail){pendingThread=event.detail;location.hash='chat'}})
  listen(find('.chat-meeting'), 'click', () => {
    meetingForm.reset(); find('.chat-meeting-error').textContent = ''
    datePicker.reset()
    meeting.showModal()
  })
  listen(find('.chat-meeting-cancel'), 'click', () => meeting.close())
  listen(meetingForm, 'submit', event => {
    event.preventDefault()
    const fields = new FormData(meetingForm)
    const choice=datePicker.selection(), feedback = find('.chat-meeting-error')
    const place=fields.get('note').trim()
    if(choice.mode==='flex'){
      if(!choice.flexSummary){feedback.textContent='Уулзах боломжтой сараа сонгоно уу.';return}
      const body=`${meetingPrefix}\n${choice.flexSummary}\nОгноо, цагийг чатад тохиролцоно.${place?`\nБайршил: ${place}`:''}`
      void send(body,()=>meeting.close(),message=>{feedback.textContent=message})
      return
    }
    const date = new Date(`${choice.date}T${fields.get('time')}`)
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      feedback.textContent = 'Ирээдүйн огноо, цаг сонгоно уу.'; return
    }
    const note = place + (choice.tolerance?`${place?' · ':''}± ${choice.tolerance} хоног боломжтой`:'')
    feedback.textContent = ''
    if (!selected || busy) return
    const threadId = selected, owner = userId
    if(selected === preview?.id){
      previewEntries.push({id:crypto.randomUUID(),sender_id:userId,body:meetingPrefix,created_at:Date.now(),meeting_id:crypto.randomUUID(),starts_at:date.getTime(),note,meeting_status:'pending',proposer_id:userId})
      meeting.close();void show(selected);return
    }
    busy = true; meetingForm.querySelector('button[type="submit"]').disabled = true
    void request(`/api/v1/chats/${encodeURIComponent(threadId)}/meetings`, { method: 'POST', body: { startsAt: date.getTime(), note } })
      .then(() => { if (owner === userId && selected === threadId) { meeting.close(); void load(threadId) } })
      .catch(error => { if (owner === userId && selected === threadId) feedback.textContent = error.message })
      .finally(() => { busy = false; meetingForm.querySelector('button[type="submit"]').disabled = false })
  })
  return {
    setVisible(visible, connected, nextUser, profileVisible = false, securityVisible = false, calendarVisible = false, notificationsVisible = false) {
      if (contractDialog.open && (!visible || nextUser !== userId)) contractDialog.close()
      const wasProfile = page.classList.contains('is-profile')
      page.classList.toggle('is-profile', profileVisible)
      find('.profile-screen').hidden = !profileVisible || securityVisible || calendarVisible || notificationsVisible
      find('.security-screen').hidden = !securityVisible
      find('.workspace-calendar').hidden = !calendarVisible
      find('.notification-screen').hidden = !notificationsVisible
      for (const link of page.querySelectorAll('[data-workspace]')) {
        if (link.dataset.workspace === (notificationsVisible ? 'notifications' : calendarVisible ? 'calendar' : securityVisible ? 'security' : profileVisible ? 'profile' : 'chat')) link.setAttribute('aria-current','page')
        else link.removeAttribute('aria-current')
      }
      const reconnect = userId !== nextUser || ready !== connected
      const changed = visible === page.hidden || reconnect || profileVisible || wasProfile
      page.hidden = !visible && !profileVisible
      if (!changed) return
      revision++
      if (userId !== nextUser) {
        retryMessage = undefined; outgoing = undefined; pendingThread = null; messageCache.clear(); chats = []; selected = null
        draftListing = null; input.value = ''; meeting.close(); resetThread()
      }
      userId = nextUser; ready = connected
      if(reconnect)restoreConsent()
      if (reconnect) { closeSocket(); connect() }
      if (!visible) { meeting.close(); if (userId) void sync(); return }
      renderRows()
      if (pendingThread && userId) {
        const id = pendingThread
        pendingThread = null
        if (chats.some(thread => thread.id === id)) { void show(id); void sync() }
        else void load(id)
      } else if (pendingListing && userId) void start(pendingListing)
      else if (chats.length) {
        const thread = chats.find(item => item.id === selected) || chats[0]
        void show(thread.id)
        void sync()
      } else void load()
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
