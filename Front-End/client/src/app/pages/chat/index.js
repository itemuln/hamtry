import { managementMarkup, setupManagement } from '../management.js'
import { setupAgreements, renderEscrow } from './agreements/index.js'
import { decisionButton } from './decision.js'
import { searchIcon } from '../../components/search-icons.js'
import { documentsMarkup, setupDocuments } from '../dashboard/contract-documents.js'
import { setupRail } from '../workspace-rail.js'
import { setupAttachments, postMessage, renderAttachment } from './attachments.js'
import { notificationCenterMarkup } from '../notification-center.js'
import { meetingPickerMarkup, setupMeetingPicker } from './meeting-picker.js'
import { calendarMarkup, setupWorkspaceCalendar, workspaceIcon } from '../workspace-calendar.js'
import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../../state/api.js'
import {
  exampleId,
  exampleName,
  fillContractDocx,
  getDocument,
  getExampleDocument,
  listDocuments,
} from '../../state/document-store.js'

const calendarIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>'
const sendIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 12 20 4l-4 16-4-7Z"/><path d="m12 13 8-9"/></svg>'
const chatIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9h8m-8 3h5"/></svg>'
const formatClock = new Intl.DateTimeFormat('mn-MN', { timeStyle: 'short', hourCycle: 'h23' })
const formatDay = new Intl.DateTimeFormat('mn-MN', { dateStyle: 'medium' })
const formatShortDay = new Intl.DateTimeFormat('mn-MN', { month: 'numeric', day: 'numeric' })
const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toLocaleUpperCase()
const meetingPrefix = 'Уулзалтын санал'
export function chatMarkup() {
  return `<section class="provider-chat" aria-label="Чат" hidden>
    <div class="chat-shell">
      <nav class="chat-app-rail" aria-label="Модулиуд"><button type="button" class="workspace-toggle" aria-label="Хажуугийн цэсийг дэлгэх" aria-expanded="false">${workspaceIcon('menu')}</button>
        <a href="#profile" data-workspace="profile"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Хувийн мэдээлэл</span></a><a href="#security" data-workspace="security"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg><span>Аюулгүй байдал</span></a><a href="#chat" data-workspace="chat">${chatIcon}<span>Чат</span></a>
      <a href="#dashboard/leases" data-workspace="leases">${workspaceIcon('contract')}<span>Миний гэрээнүүд</span></a>
      <a href="#escrow" data-workspace="escrow">${searchIcon('money')}<span>Эскроу</span></a>
      <a href="#calendar"  data-workspace="calendar">${calendarIcon}<span>Хуанли</span></a><a href="#dashboard/documents" data-workspace="documents">${workspaceIcon('file')}<span>Гэрээ, баримт бичиг</span></a><a href="#notifications" data-workspace="notifications" aria-label="Мэдэгдэл">${workspaceIcon('bell')}<span>Мэдэгдэл</span><small data-notification-count hidden></small></a>
      </nav>
      ${managementMarkup()}
      ${documentsMarkup()}
      ${calendarMarkup()}
      ${notificationCenterMarkup()}
      <section class="profile-screen" aria-label="Миний профайл" hidden><div class="profile-screen-content"></div></section>
      <section class="escrow-screen" hidden></section>
      <section class="security-screen" aria-label="Аюулгүй байдал" hidden></section>
      <aside class="chat-conversations" aria-label="Хадгалсан зар ба чат">
        <label class="chat-search">${workspaceIcon('search')}<span class="sr-only">Чат хайх</span><input type="search" placeholder="Хайх" autocomplete="off"></label><div class="chat-list-heading" role="group" aria-label="Чатын жагсаалт"><button type="button" class="chat-messages-toggle" aria-pressed="true">${chatIcon}Мессежүүд</button><button type="button" class="chat-requests-toggle" aria-pressed="false">${searchIcon('mail')}Хүсэлтүүд</button></div>
        <h3 class="chat-section-title">Хадгалсан</h3><div class="chat-saved-list"></div>
        <h3 class="chat-section-title chat-recent-caption" hidden>Мессежүүд</h3><div class="chat-conversation-list"></div>
        <p class="chat-search-empty" hidden>Илэрц алга.</p>
      </aside>
      <section class="chat-thread" aria-label="Харилцан яриа">
        <header class="chat-thread-header" hidden>
          <span class="chat-person-avatar" data-chat-initial aria-hidden="true"></span>
          <div><h2 data-chat-name></h2><small data-chat-presence></small></div>
          <a class="chat-context-link"><span data-chat-context-title></span><span aria-hidden="true">|</span><span>Дэлгэрэнгүй харах</span></a>
        </header>
        <section class="chat-request" aria-label="Чатын хүсэлт" hidden></section>
        <div class="chat-thread-messages" role="log" aria-live="polite" hidden></div>
        <div class="chat-empty" role="status"><span aria-hidden="true">${chatIcon}</span><p></p><hamtry-button class="chat-login" variant="outline" type="button" hidden>Нэвтрэх</hamtry-button>
          <div class="chat-block-actions" hidden>
            <a class="chat-primary" href="#rooms">Нүүр рүү буцах</a>
          </div></div>
        <small class="chat-live-state" data-chat-live aria-live="polite" hidden></small>
        <form class="chat-compose" hidden>
          <button class="chat-more chat-tool" type="button" aria-label="Нэмэлт үйлдэл" aria-expanded="false" aria-controls="chat-tools-menu">${workspaceIcon('burger')}</button>
          <div id="chat-tools-menu" class="chat-tools-menu" hidden>
            <button type="button" data-chat-action="price">${searchIcon('money')}<span>Үнийн санал</span></button>
            <button type="button" data-chat-action="terms">${workspaceIcon('contract')}<span>Нөхцөл санал болгох</span></button>
            <button type="button" data-chat-action="file" >${workspaceIcon('file')}<span>Файл</span></button>
            <button type="button" data-chat-action="contract">${workspaceIcon('contract')}<span>Гэрээ харах</span></button>
            <button type="button" data-chat-action="listing">${workspaceIcon('info')}<span>Зарын мэдээлэл</span></button>
            <button type="button" data-chat-action="block"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></svg><span>Блоклох</span></button>
          </div>
          <input class="chat-file-input" type="file" accept=".pdf,.txt" hidden>
          <div class="chat-composer-content"><div class="chat-attachment-preview" hidden></div><textarea aria-label="Мессеж бичих" id="chat-message-input" name="message" rows="1" maxlength="1000" placeholder="Мессеж бичих…" required></textarea></div>
          <input class="chat-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
          <button class="chat-attach chat-tool" type="button" aria-label="Зураг нэмэх" title="Зураг нэмэх">${workspaceIcon('image')}</button>
          <hamtry-button class="chat-meeting" variant="ghost" type="button" aria-label="Уулзалт товлох" title="Уулзалт товлох">${calendarIcon}</hamtry-button>
          <hamtry-button class="chat-send" variant="ghost" type="submit" aria-label="Илгээх" title="Илгээх">${sendIcon}</hamtry-button>
        </form>
      </section>
    </div>
    <dialog class="chat-block-dialog" role="alertdialog" aria-labelledby="block-title" aria-describedby="block-description">
      <h2 id="block-title">Энэ хэрэглэгчийг блоклох уу?</h2>
      <p id="block-description">Бүх зарын чатад та хоёр харилцах боломжгүй болно. Блокоо Тохиргоо → Нууцлал хэсгээс тайлж болно.</p>
      <footer>
        <button type="button" class="chat-secondary" data-block-cancel autofocus>Болих</button>
        <hamtry-button type="button" variant="destructive" data-block-confirm>Блоклох</hamtry-button>
      </footer>
    </dialog>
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
          <hamtry-button type="button" data-contract-done hidden>Болсон</hamtry-button>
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
  const find = (selector) => page.querySelector(selector)
  const savedRows = find('.chat-saved-list'),
    rows = find('.chat-conversation-list')
  const search = find('.chat-search input'),
    requestToggle = find('.chat-requests-toggle')
  const messagesToggle = find('.chat-messages-toggle')
  let requestOnly = false
  const list = find('.chat-thread-messages'),
    form = find('.chat-compose'),
    input = find('#chat-message-input')
  const empty = find('.chat-empty'),
    login = find('.chat-login'),
    header = find('.chat-thread-header'),
    contextLink = find('.chat-context-link'),
    contextTitle = find('[data-chat-context-title]')
  const meeting = find('.chat-meeting-dialog'),
    meetingForm = find('.chat-meeting-form')
  const datePicker = setupMeetingPicker(meetingForm, listen)
  let chats = [],
    selected,
    draftListing,
    pendingListing,
    pendingPrice,
    pendingThread,
    renderedThread,
    userId,
    ready = false,
    revision = 0,
    busy = false
  const deals = setupAgreements(
    root,
    () => ({ id: selected, listing: draftListing, user: userId }),
    async (id) => {
      if (selected === id || draftListing) {
        draftListing = null
        await load(id)
      }
    },
    (terms, lease) => showContracts(terms, lease),
  )
  setupManagement(root, listen, lease => deals.documentView(lease.chat_id, { deal_id: lease.id }, true, lease))
  const messageCache = new Map()
  let outgoing
  const cacheMessages = (id, messages) => {
    messageCache.delete(id)
    messageCache.set(id, messages)
    if (messageCache.size > 12) messageCache.delete(messageCache.keys().next().value)
  }
  let socket,
    reconnectTimer,
    typingTimer,
    lastTyping = 0,
    syncing = false,
    syncAgain = false
  const live = find('[data-chat-live]'),
    presence = find('[data-chat-presence]')
  const changeConsent = async (thread, state) => {
    const id = thread.id,
      account = userId
    const buttons = gate.querySelectorAll('button')
    for (const button of buttons) button.disabled = true
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(id)}/identity`, {
        method: 'PUT',
        body: { state },
      })
      if (userId !== account) return
      const chat = chats.find((item) => item.id === id)
      if (chat) chat.identity_state = data.identity_state
      updateDashboardCounts()
      if (selected !== id || page.hidden) return
      selectRequests(state === 'private')
      await show(id)
    } catch (error) {
      if (userId === account && selected === id) status(error.message)
    } finally {
      for (const button of buttons) button.disabled = false
    }
  }
  const gate = find('.chat-request'),
    rail = find('.chat-app-rail'),
    toggle = find('.workspace-toggle')
  // Өрөөтэй, хамтрагч хайж буй тал нь owner; өрөө хайгч нь seeker.
  // Эзэмшигч өрөө хайгчийн нэрийг шууд харна. Эсрэг чиглэлд зөвшөөрөл хэрэгтэй.
  const isRoommateSeeker = (thread) => Boolean(userId && thread?.owner_id === userId)
  const consentFor = (thread) => thread?.identity_state || 'pending'
  const sharedIdentity = (thread) => isRoommateSeeker(thread) || thread?.identity_state === 'shared'
  const peerPhoto = (thread) =>
    thread.has_avatar && sharedIdentity(thread) ? `/api/v1/chats/${encodeURIComponent(thread.id)}/avatar` : ''
  const displayName = (thread) => (sharedIdentity(thread) ? thread.other_name : 'Нууцлалтай хэрэглэгч')
  setupRail(rail, toggle)
  setupDocuments(page, listen, root.state.user)
  for (const link of rail.querySelectorAll('a')) {
    link.setAttribute('aria-label', link.textContent.trim())
    link.title = link.textContent.trim()
  }
  const realtime = (kind, details = {}) => {
    if (selected && !page.hidden && !document.hidden && socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ kind, chatId: selected, ...details }))
  }
  const presenceTimer = setInterval(() => realtime('presence'), 30000)
  listen(document, 'visibilitychange', () => {
    if (!document.hidden && !page.hidden) {
      realtime('presence')
      void sync()
    }
  })
  const closeSocket = () => {
    clearTimeout(reconnectTimer)
    if (socket) {
      socket.onclose = null
      socket.close()
      socket = null
    }
  }
  onCleanup(() => {
    revision++
    closeSocket()
    clearInterval(presenceTimer)
    clearTimeout(typingTimer)
    meeting.close()
  })
  const readKey = () => `hamtry-chat-read:${userId}`
  const readTimes = () => {
    try {
      return JSON.parse(localStorage.getItem(readKey()) || '{}')
    } catch {
      return {}
    }
  }
  const markRead = (thread) => {
    if (!userId || !thread.last_at) return
    try {
      localStorage.setItem(readKey(), JSON.stringify({ ...readTimes(), [thread.id]: thread.last_at }))
    } catch {
      /* Private browsing can disable storage. */
    }
  }
  const updateDashboardCounts = () => {
    const pending = chats.filter((thread) => thread.incoming_request && consentFor(thread) === 'pending').length
    root.querySelector('[data-chat-count-summary]').textContent = chats.length
    root.querySelector('[data-request-count]').textContent = pending
    root.querySelector('[data-request-summary]').textContent =
      pending ? `${pending} хүсэлт хариу хүлээж байна` : 'Шинэ хүсэлт алга'
  }

  const blockDialog = find('.chat-block-dialog')
  const blockActions = find('.chat-block-actions')
  const confirmBlock = find('[data-block-confirm]')
  const status = (message, needsLogin = false) => {
    blockActions.hidden = true
    empty.hidden = !message
    empty.classList.toggle('is-thread-status', !header.hidden)
    empty.querySelector('p').textContent = message
    login.hidden = !needsLogin
  }
  const attachments = setupAttachments(form, input, listen, status)
  const resetThread = () => {
    renderedThread = null
    header.hidden = true
    form.hidden = true
    list.hidden = true
    gate.hidden = true
    list.replaceChildren()
  }
  const showBlocked = () => {
    blockDialog.close()
    resetThread()
    closeTools()
    deals.close()
    meeting.close()
    if (contractDialog.open) contractDialog.close()
    live.hidden = true
    attachments.clear()
    input.value = ''
    status('Та тухайн хэрэглэгчтэй харилцах боломжгүй байна.')
    blockActions.hidden = false
  }
  const addMessage = (message) => {
    const mine = message.sender_id === userId
    const previous = list.lastElementChild?.classList.contains('chat') ? list.lastElementChild : null
    const day = new Date(message.created_at).toDateString()
    if (previous?.dataset.day !== day) {
      const divider = document.createElement('p')
      divider.className = 'chat-day'
      divider.textContent = formatDay.format(message.created_at)
      list.append(divider)
    }
    // Teams шиг: нэг хүний 5 минут дотор дараалсан мессежийг нэг бүлэгт нэгтгэнэ.
    const grouped =
      previous?.dataset.day === day &&
      previous.dataset.sender === message.sender_id &&
      message.created_at - Number(previous.dataset.at) < 300000
    const row = document.createElement('div')
    row.className = `chat ${mine ? 'chat-end' : 'chat-start'}${grouped ? '' : ' chat-group'}`
    Object.assign(row.dataset, { sender: message.sender_id, at: message.created_at, day })
    const bubble = document.createElement('div')
    bubble.className = 'chat-bubble'
    const content = document.createElement('div')
    content.className = 'chat-body'
    if (message.deal_id && (message.deal_proposal || message.latest_deal)) {
      deals.card(
        content,
        message,
        chats.find((thread) => thread.id === selected),
      )
    } else if (message.meeting_id) {
      content.classList.add('chat-proposal')
      const icon = document.createElement('span')
      icon.className = 'chat-proposal-icon'
      icon.innerHTML = calendarIcon
      const copy = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = meetingPrefix
      const date = new Date(message.starts_at)
      const details = document.createElement('div')
      details.className = 'chat-meeting-details'
      const day = document.createElement('time')
      day.dateTime = date.toISOString()
      day.textContent = `${date.getMonth() + 1}-р сарын ${date.getDate()} · ${formatClock.format(message.starts_at)}`
      details.append(day)
      if (message.note) {
        const place = document.createElement('span')
        place.className = 'chat-meeting-place'
        place.innerHTML = workspaceIcon('pin')
        const text = document.createElement('span')
        text.textContent = message.note
        place.append(text)
        details.append(place)
      }
      const state = document.createElement('small')
      state.textContent =
        message.meeting_status === 'pending' && message.starts_at <= Date.now()
          ? 'Хугацаа өнгөрсөн'
          : { pending: 'Хариу хүлээж байна', accepted: 'Зөвшөөрсөн', rejected: 'Татгалзсан' }[
              message.meeting_status
            ]
      copy.append(title, details, state)
      if (
        message.meeting_status === 'pending' &&
        message.starts_at > Date.now() &&
        message.proposer_id !== userId
      ) {
        const actions = document.createElement('span')
        actions.className = 'chat-proposal-actions'
        for (const [decision, label] of [
          ['accepted', 'Зөвшөөрөх'],
          ['rejected', 'Татгалзах'],
        ]) {
          const button = document.createElement('hamtry-button')
          button.setAttribute('type', 'button')
          button.setAttribute('variant', decision === 'accepted' ? 'primary' : 'outline')
          button.textContent = label
          button.addEventListener('click', async () => {
            for (const control of actions.children) control.disabled = true
            try {
              await request(
                `/api/v1/chats/${encodeURIComponent(selected)}/meetings/${encodeURIComponent(message.meeting_id)}/decision`,
                { method: 'POST', body: { status: decision } },
              )
              await show(selected)
              if (decision === 'accepted') root.dispatchEvent(new Event('hamtry-meetings-changed'))
              root.dispatchEvent(new Event('hamtry-notifications-changed'))
            } catch (error) {
              status(error.message)
              for (const control of actions.children) control.disabled = false
            }
          })
          actions.append(button)
        }
        copy.append(actions)
      }
      content.append(icon, copy)
    } else if (message.attachment_type) {
      renderAttachment(content, selected, message)
    } else if (message.body.startsWith(meetingPrefix + '\n')) {
      const title = document.createElement('strong')
      title.textContent = meetingPrefix
      const details = document.createElement('span')
      details.textContent = message.body.slice(meetingPrefix.length + 1)
      const icon = document.createElement('span')
      icon.className = 'chat-proposal-icon'
      icon.innerHTML = calendarIcon
      const copy = document.createElement('div')
      copy.append(title, details)
      content.classList.add('chat-proposal')
      content.append(icon, copy)
    } else if (message.ending_id) {
      const link = document.createElement('a')
      link.href = '#dashboard/leases/' + message.ending_id
      link.textContent = 'Хүсэлт харах'
      content.append(message.body, document.createElement('br'), link)
    } else content.textContent = message.body
    bubble.append(content)
    if (message.pending) {
      const pending = document.createElement('small')
      pending.className = 'chat-delivery-pending'
      pending.textContent = 'Илгээж байна…'
      bubble.append(pending)
    }
    if (message.body) {
      const copy = document.createElement('button')
      copy.type = 'button'
      copy.className = 'chat-copy'
      copy.textContent = 'Хуулах'
      copy.setAttribute('aria-label', 'Мессеж хуулах')
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(message.body)
          copy.textContent = 'Хууллаа'
        } catch {
          status('Мессежийг сонгоод хуулна уу.')
        }
      })
      bubble.append(copy)
    }
    row.append(bubble)
    list.append(row)
  }
  const savedPlaces = () => {
    const ids = new Set(root.state.saved.get())
    return [
      ...new Map(
        [...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()]
          .filter((item) => ids.has(item.id) && !item.demo && item.ownerId !== userId)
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
      seen = userId ? readTimes() : {}
    savedRows.replaceChildren()
    rows.replaceChildren()
    const appendRow = (target, place, thread) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chat-conversation'
      if (
        !thread?.blocked &&
        thread?.last_sender_id &&
        thread.last_sender_id !== userId &&
        thread.last_at > Math.max(seen[thread.id] || 0, thread.read_at || 0)
      )
        button.dataset.unread = ''
      button.dataset.pending = String(
        Boolean(thread && isRoommateSeeker(thread) && ['pending', 'private'].includes(consentFor(thread))),
      )
      button.dataset.declined = String(Boolean(thread && consentFor(thread) === 'private'))
      if (thread) button.dataset.chatId = thread.id
      else button.dataset.listingId = place.id
      if ((thread && selected === thread.id) || (!thread && draftListing === place.id))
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
          ? `${userId && thread.last_sender_id === userId ? 'Та: ' : ''}${thread.last_message}`
          : thread.listing_title
      if (thread?.blocked) detail.textContent = 'Харилцах боломжгүй'
      copy.append(title, detail)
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
      const attached = chats.filter((item) => item.listing_id === place.id)
      if (!attached.length) appendRow(savedRows, place)
      for (const thread of attached) {
        paired.add(thread.id)
        appendRow(savedRows, place, thread)
      }
    }
    for (const thread of chats) if (!paired.has(thread.id)) appendRow(rows, null, thread)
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

  // Чат хараахан үүсээгүй зар дээр дарахад шууд бичих талбар гаргана; чатыг эхний мессеж илгээхэд үүсгэнэ.
  const listingPlace = (id) =>
    [...(root.state.catalog.get() || []), ...root.state.remoteSaved.get()].find((item) => item.id === id)
  const openDraft = (place) => {
    attachments.clear()
    revision++
    selected = null
    draftListing = place.id
    meeting.close()
    input.value = ''
    renderRows()
    resetThread()
    const name = 'Нууцлалтай хэрэглэгч'
    contextTitle.textContent = place.title
    contextLink.href = `#listing/${encodeURIComponent(place.id)}`
    find('[data-chat-name]').textContent = name
    find('[data-chat-initial]').textContent = initials(name)
    header.hidden = false
    list.hidden = false
    form.hidden = false
    find('.chat-meeting').hidden = true
    status('Эхний мессежээ бичээрэй.')
    input.focus()
  }
  const confirmRead = (thread, messages) => {
    markRead(thread)
    renderRows()
    realtime('presence')
    const incoming = messages.findLast((item) => item.sender_id !== userId)
    if (incoming && incoming.created_at > (thread.read_at || 0)) realtime('read', { messageId: incoming.id })
  }
  const renderThread = (thread, messages) => {
    renderedThread = { id: thread.id, consent: consentFor(thread), peerReadAt: thread.peer_read_at }
    const id = thread.id
    list.replaceChildren()
    const lastOwn = messages.findLast((item) => item.sender_id === userId)
    messages.forEach((message) => {
      addMessage(message)
      if (message === lastOwn && message.created_at <= thread.peer_read_at) {
        const receipt = document.createElement('small')
        receipt.className = 'chat-read-receipt'
        receipt.textContent = 'Уншсан'
        list.lastElementChild.append(receipt)
      }
    })
    const loadOlder = (before) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chat-secondary chat-older'
      button.textContent = 'Өмнөх мессежүүд'
      button.addEventListener('click', async () => {
        button.disabled = true
        try {
          const { data } = await request(
            `/api/v1/chats/${encodeURIComponent(id)}/messages?before=${encodeURIComponent(before)}`,
          )
          if (!button.isConnected) return
          const height = list.scrollHeight
          button.remove()
          const existing = [...list.children]
          list.replaceChildren()
          data.forEach(addMessage)
          // Хуучин ба шинэ хэсгийн заагт ижил өдрийн тусгаарлагч давхардахгүй.
          const lastDay = [...list.querySelectorAll('.chat-day')].at(-1)?.textContent
          if (existing[0]?.classList.contains('chat-day') && existing[0].textContent === lastDay)
            existing.shift()
          existing.forEach((node) => list.append(node))
          if (data.length === 100) loadOlder(data[0].id)
          list.scrollTop += list.scrollHeight - height
        } catch (error) {
          if (button.isConnected) {
            status(error.message)
            button.disabled = false
          }
        }
      })
      list.prepend(button)
    }
    if (messages.length === 100) loadOlder(messages[0].id)
    header.hidden = false
    form.hidden = false
    list.hidden = false
    find('.chat-meeting').hidden = false
    gate.replaceChildren()
    const stage = consentFor(thread)
    gate.hidden = stage === 'shared'
    if (!gate.hidden) {
      const copy = document.createElement('div'),
        title = document.createElement('strong'),
        detail = document.createElement('p'),
        actions = document.createElement('div')
      actions.className = 'chat-request-actions'
      if (isRoommateSeeker(thread)) {
        title.textContent = stage === 'pending' ? 'Хувийн мэдээллээ хуваалцах уу?' : 'Татгалзсан хүсэлт'
        detail.textContent =
          stage === 'pending' ? '(Профайл зураг, нэр)' : 'Хүсэлтүүдэд хадгалсан. Хүсвэл дахин нээж болно.'
        if (stage === 'pending')
          actions.append(
            decisionButton(true, 'Хувийн мэдээллээ хуваалцах', () => changeConsent(thread, 'shared')),
            decisionButton(false, 'Хувийн мэдээллээ хуваалцахгүй', () => changeConsent(thread, 'private')),
          )
        if (stage === 'private') {
          const reopen = document.createElement('button')
          reopen.type = 'button'
          reopen.className = 'chat-secondary'
          reopen.textContent = 'Дахин нээх'
          reopen.addEventListener('click', () => void changeConsent(thread, 'pending'))
          actions.append(reopen)
        }
      } else {
        title.textContent = 'Хувийн мэдээлэл нууц байна'
        detail.textContent = 'Харилцагч зөвшөөрсний дараа нэр, профайл зураг нь харагдана.'
      }
      if (thread?.blocked) detail.textContent = 'Харилцах боломжгүй'
      copy.append(title, detail)
      gate.append(copy, actions)
    }
    status(messages.length ? '' : 'Эхний мессежээ бичээрэй.')
    if (outgoing?.threadId === id && outgoing.owner === userId) addMessage(outgoing.message)
    list.scrollTop = list.scrollHeight
  }
  const show = async (id) => {
    const thread = chats.find((item) => item.id === id)
    if (!thread) return
    if (selected !== id) {
      blockDialog.close()
      attachments.clear()
      input.value = ''
      meeting.close()
      presence.textContent = ''
      live.hidden = true
      clearTimeout(typingTimer)
    }
    selected = id
    draftListing = null
    const current = ++revision
    renderRows()
    if (thread.blocked) {
      messageCache.delete(id)
      showBlocked()
      return
    }
    contextTitle.textContent = thread.listing_title
    contextLink.href = `#listing/${encodeURIComponent(thread.listing_id)}`
    find('[data-chat-name]').textContent = displayName(thread)
    const avatar = find('[data-chat-initial]')
    avatar.textContent = initials(displayName(thread))
    if (peerPhoto(thread)) {
      const image = document.createElement('img')
      image.alt = ''
      image.src = peerPhoto(thread)
      avatar.replaceChildren(image)
    }
    const cached = messageCache.get(id)
    if (renderedThread?.id !== id) {
      if (cached) renderThread(thread, cached)
      else {
        resetThread()
        status('Мессежүүдийг ачаалж байна…')
      }
    }
    try {
      const { data } = await request(`/api/v1/chats/${encodeURIComponent(id)}/messages`)
      if (current !== revision || messageCache.get(id) !== cached || outgoing?.threadId === id) return
      cacheMessages(id, data)
      if (
        renderedThread?.id !== id ||
        renderedThread.consent !== consentFor(thread) ||
        renderedThread.peerReadAt !== thread.peer_read_at ||
        !cached ||
        JSON.stringify(cached) !== JSON.stringify(data)
      )
        renderThread(thread, data)
      else status(data.length ? '' : 'Эхний мессежээ бичээрэй.')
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
    // Зэрэг явж буй sync эхний чатыг сонгохгүйн тулд нээх гэж буй чатыг урьдчилан тэмдэглэнэ.
    if (preferredId) selected = preferredId
    if (!userId) {
      resetThread()
      renderRows()
      const needsLogin = ready && userId === null
      status(needsLogin ? 'Чатлахын тулд нэвтэрнэ үү.' : 'Чатыг бэлдэж байна…', needsLogin)
      return
    }
    if (!chats.length) {
      resetThread()
      status('Харилцан яриаг ачаалж байна…')
    }
    try {
      const result = await request('/api/v1/chats')
      if (current !== revision) return
      chats = result.data
      renderRows()
      const next = chats.find((thread) => thread.id === preferredId) || chats[0]
      if (next) await show(next.id)
      else status('Хадгалсан зараасаа сонгоод чат эхлүүлээрэй.')
    } catch (error) {
      if (current === revision) status(error.message, error.status === 401)
    }
  }
  const sync = async () => {
    if (!userId) return
    if (syncing) {
      syncAgain = true
      return
    }
    syncing = true
    const owner = userId
    try {
      const { data } = await request('/api/v1/chats')
      if (userId !== owner) return
      const current = chats.find((thread) => thread.id === selected)
      chats = data
      renderRows()
      if (page.hidden || page.classList.contains('is-profile')) {
        const thread = chats.find((item) => item.id === selected) || chats[0]
        if (thread && !thread.blocked && !messageCache.has(thread.id)) {
          const { data: messages } = await request(`/api/v1/chats/${encodeURIComponent(thread.id)}/messages`)
          if (userId === owner && !messageCache.has(thread.id)) cacheMessages(thread.id, messages)
        }
        return
      }
      const next = chats.find((thread) => thread.id === selected)
      if (
        next &&
        (next.blocked !== current?.blocked ||
          next.identity_state !== current?.identity_state ||
          next.updated_at !== current?.updated_at ||
          next.peer_read_at !== current?.peer_read_at)
      )
        void show(next.id)
      else if (!next && !draftListing) {
        if (selected) messageCache.delete(selected)
        if (chats.length) void show(chats[0].id)
        else {
          revision++
          selected = null
          resetThread()
          status('Хадгалсан зараасаа сонгоод чат эхлүүлээрэй.')
        }
      }
    } catch (error) {
      if (owner === userId && [401, 403].includes(error.status)) {
        revision++
        messageCache.clear()
        chats = []
        updateDashboardCounts()
        selected = null
        resetThread()
        renderRows()
        status(error.message, error.status === 401)
      }
    } finally {
      syncing = false
      if (syncAgain) {
        syncAgain = false
        void sync()
      }
    }
  }
  const connect = () => {
    if (!userId || !ready || socket) return
    const owner = userId
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const connection = new WebSocket(`${protocol}//${location.host}/api/v1/chats/events`)
    socket = connection
    connection.onopen = () => {
      if (socket === connection) {
        realtime('presence')
        void sync()
      }
    }
    connection.onmessage = ({ data }) => {
      if (socket !== connection) return
      if (data === 'changed') {
        void sync()
        root.dispatchEvent(new Event('hamtry-meetings-changed'))
        root.dispatchEvent(new Event('hamtry-notifications-changed'))
        return
      }
      let event
      try {
        event = JSON.parse(data)
      } catch {
        return
      }
      if (page.hidden || event.chatId !== selected) return
      if (event.kind === 'presence') presence.textContent = event.online ? 'Онлайн' : ''
      if (event.kind === 'typing') {
        live.textContent = 'Бичиж байна…'
        live.hidden = false
        clearTimeout(typingTimer)
        typingTimer = setTimeout(() => {
          live.hidden = true
        }, 3500)
      }
    }
    connection.onclose = ({ code }) => {
      if (socket !== connection) return
      socket = null
      if (userId === owner && ready && code !== 1008) reconnectTimer = setTimeout(connect, 3000)
    }
  }
  const start = async (listingId) => {
    if (!userId) {
      pendingListing = listingId
      root.querySelector('.profile-dialog').showModal()
      return
    }
    pendingListing = null
    const offer = pendingPrice === listingId
    pendingPrice = null
    const existing = chats.find((thread) => thread.listing_id === listingId)
    if (existing) {
      void show(existing.id)
      if (offer && !existing.blocked) deals.propose()
      return
    }
    const place = listingPlace(listingId)
    if (place) {
      openDraft(place)
      if (offer) deals.propose()
      return
    }
    const current = ++revision
    resetThread()
    status('Чатыг нээж байна…')
    try {
      const result = await request('/api/v1/chats', { method: 'POST', body: { listingId } })
      if (current === revision) {
        await load(result.data.id)
        if (offer && selected === result.data.id) deals.propose()
      }
    } catch (error) {
      if (current !== revision) return
      if (error.code === 'CHAT_BLOCKED') return showBlocked()
      status(error.message)
      if (error.code === 'VERIFICATION_INCOMPLETE') {
        location.hash = 'security'
      }
    }
  }
  for (const container of [savedRows, rows])
    listen(container, 'click', (event) => {
      const button = event.target.closest('button')
      if (button?.dataset.chatId) void show(button.dataset.chatId)
      else if (button?.dataset.listingId) void start(button.dataset.listingId)
    })
  listen(login, 'click', () => root.querySelector('.profile-dialog').showModal())
  let retryMessage
  const send = async (body, onSuccess, onError, file) => {
    if ((!body && !file) || !selected || busy) return
    const threadId = selected,
      owner = userId
    if (
      retryMessage?.threadId !== threadId ||
      retryMessage.owner !== owner ||
      retryMessage.body !== body ||
      retryMessage.file !== file
    )
      retryMessage = { threadId, owner, body, file, key: crypto.randomUUID() }
    const idempotencyKey = retryMessage.key
    busy = true
    const controls = [form.querySelector('.chat-send'), meetingForm.querySelector('button[type="submit"]')]
    controls.forEach((button) => {
      button.disabled = true
    })
    const pending = {
      threadId,
      owner,
      message: { id: idempotencyKey, sender_id: owner, body, created_at: Date.now(), pending: true },
    }
    outgoing = pending
    if (selected === threadId && !list.hidden) {
      status('')
      addMessage(pending.message)
      list.scrollTop = list.scrollHeight
    }
    try {
      const { data } = await postMessage(threadId, body, idempotencyKey, file)
      if (userId !== owner || outgoing !== pending) return
      outgoing = undefined
      retryMessage = undefined
      const messages = [
        ...(messageCache.get(threadId) || []).filter((message) => message.id !== data.id),
        data,
      ]
        .sort((a, b) => a.created_at - b.created_at || (a.id > b.id ? 1 : -1))
        .slice(-100)
      cacheMessages(threadId, messages)
      const thread = chats.find((item) => item.id === threadId)
      if (thread) {
        thread.last_message = data.body
        thread.last_at = data.created_at
        thread.last_sender_id = userId
      }
      if (thread && selected === threadId && !page.hidden && !page.classList.contains('is-profile')) {
        revision++
        renderThread(thread, messages)
        onSuccess()
      }
      renderRows()
    } catch (error) {
      if (outgoing !== pending) return
      outgoing = undefined
      if (
        userId === owner &&
        !page.hidden &&
        selected === threadId &&
        !page.classList.contains('is-profile')
      ) {
        const thread = chats.find((item) => item.id === threadId)
        if (thread) {
          revision++
          renderThread(thread, messageCache.get(threadId) || [])
        }
        onError(error.message)
      }
    } finally {
      busy = false
      controls.forEach((button) => {
        button.disabled = false
      })
    }
  }
  listen(input, 'input', () => {
    const now = Date.now()
    if (input.value && now - lastTyping >= 2400) {
      lastTyping = now
      realtime('typing')
    }
  })
  listen(form, 'submit', async (event) => {
    event.preventDefault()
    const file = attachments.file,
      body = input.value.trim()
    if ((!body && !file) || busy) return
    if (draftListing) {
      const listingId = draftListing
      busy = true
      try {
        const result = await request('/api/v1/chats', { method: 'POST', body: { listingId } })
        if (draftListing !== listingId) return
        draftListing = null
        selected = result.data.id
        await load(result.data.id)
        if (selected !== result.data.id) return
      } catch (error) {
        if (draftListing === listingId) {
          if (error.code === 'CHAT_BLOCKED') return showBlocked()
          status(error.message)
          if (error.code === 'VERIFICATION_INCOMPLETE') location.hash = 'security'
        }
        return
      } finally {
        busy = false
      }
      input.value = body
    }
    input.value = ''
    void send(
      body,
      () => {
        if (attachments.file === file) attachments.clear()
      },
      (message) => {
        if (!input.value) input.value = body
        status(message)
      },
      file,
    )
  })
  listen(input, 'keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault()
      form.requestSubmit()
    }
  })
  listen(find('.chat-attach'), 'click', () => find('.chat-photo-input').click())
  const tools = find('.chat-tools-menu'),
    more = find('.chat-more')
  const contractInput = find('.chat-contract-input')
  const contractDialog = find('.chat-contract-dialog'),
    contractList = find('.chat-contract-files')
  const contractFeedback = find('.chat-contract-feedback')
  const contractPicker = find('.chat-contract-picker'),
    contractPreview = find('.chat-contract-preview')
  const contractFrame = contractPreview.querySelector('iframe'),
    contractPrint = find('[data-contract-print]'),
    contractDone = find('[data-contract-done]')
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
  let contractThread,
    contractTerms = null,
    preparingContract = false
  const currentContract = (context) =>
    Boolean(
      context &&
        contractThread === context &&
        contractDialog.open &&
        !page.hidden &&
        (context.lease ? root.state.route.get().section === 'leases' : selected === context.id) &&
        userId === context.userId &&
        root.state.user.get()?.id === userId,
    )
  // terms: тохирсон түрээсийн нөхцөл; байхгүй бол зарын үнийг ашиглана.
  const showContracts = async (terms = null, lease = null) => {
    if (lease && root.state.route.get().section !== 'leases') return
    if (preparingContract) return
    contractTerms = terms
    const thread = lease || chats.find((item) => item.id === selected)
    if (!thread || !userId) {
      status('Гэрээ бэлдэхийн тулд харилцан яриагаа нээнэ үү.')
      return
    }
    const context = (contractThread = { id: lease?.chat_id || thread.id, userId, lease })
    contractDialog.querySelector('[data-contract-sign]').hidden = Boolean(lease)
    contractList.replaceChildren()
    contractFeedback.textContent = 'Баримт бичгүүдийг ачаалж байна…'
    contractDialog.showModal()
    // Хэлэлцээрээс нээвэл загвар сонгуулахгүй, тухайн түрээслэгчийн гэрээг шууд бөглөж харуулна.
    if (terms) return prepareContract(exampleId)
    try {
      // Жишээ гэрээ хадгалсан эсэхээс үл хамааран үргэлж эхэнд харагдана.
      const documents = [
        { id: exampleId, name: exampleName },
        ...(await listDocuments(context.userId)).filter((record) => record.id !== exampleId),
      ]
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
  const closeTools = () => {
    tools.hidden = true
    more.setAttribute('aria-expanded', 'false')
  }
  listen(more, 'click', () => {
    tools.querySelector('[data-chat-action="block"]').hidden = !selected
    tools.hidden = !tools.hidden
    more.setAttribute('aria-expanded', String(!tools.hidden))
  })
  listen(page, 'click', (event) => {
    if (!tools.contains(event.target) && !more.contains(event.target)) closeTools()
  })
  listen(page, 'keydown', (event) => {
    if (event.key === 'Escape' && !tools.hidden) {
      closeTools()
      more.focus()
    }
  })
  listen(confirmBlock, 'click', async () => {
    const id = selected, owner = userId
    if (!id || confirmBlock.disabled) return
    blockDialog.close()
    confirmBlock.disabled = true
    try {
      await request(`/api/v1/chats/${encodeURIComponent(id)}/block`, { method: 'PUT' })
      if (userId !== owner) return
      if (selected === id) {
        showBlocked()
        await load(id)
      } else await sync()
    } catch (error) {
      if (userId !== owner || selected !== id) return
      status(error.message)
    } finally {
      confirmBlock.disabled = false
    }
  })
  listen(find('[data-block-cancel]'), 'click', () => blockDialog.close())
  listen(root, 'hamtry-unblocked', () => void sync())
  listen(tools, 'click', (event) => {
    const action = event.target.closest('[data-chat-action]')?.dataset.chatAction
    if (!action) return
    closeTools()
    if (action === 'block') {
      if (!selected) return
      more.focus()
      blockDialog.showModal()
      return
    }
    if (action === 'price') deals.propose()
    else if (action === 'terms') deals.propose(true)
    else if (action === 'contract') void showContracts()
    else if (action === 'file') find('.chat-file-input').click()
    else contextLink.click()
  })
  const prepareContract = async (selection) => {
    const context = contractThread
    if (preparingContract || !currentContract(context)) return
    const thread = context.lease || chats.find((item) => item.id === selected)
    const account = root.state.user.get()
    if (!thread || account?.id !== userId) {
      contractFeedback.textContent = 'Гэрээ бөглөхийн тулд харилцан яриагаа нээнэ үү.'
      return
    }
    const isOwner = thread.owner_id === userId
    const mayShowOtherName = sharedIdentity(thread)
    const otherName = mayShowOtherName ? thread.other_name : undefined
    const owner = contractTerms?.owner || (isOwner ? account.name : otherName)
    const tenant = contractTerms?.tenant || (isOwner ? otherName : account.name)
    preparingContract = true
    contractFeedback.textContent = 'Гэрээг бөглөж байна…'
    const buttons = [...contractDialog.querySelectorAll('hamtry-button')]
    for (const button of buttons) button.disabled = true
    try {
      await request('/api/v1/chats/' + encodeURIComponent(context.id) + '/contract-access')
      if (!currentContract(context)) return
      const saved =
        selection === exampleId
          ? await getExampleDocument(context.userId)
          : typeof selection === 'string'
            ? await getDocument(selection, context.userId)
            : null
      if (!currentContract(context)) return
      if (typeof selection === 'string' && !saved) throw new Error('Баримт бичиг олдсонгүй.')
      const file = saved ? new File([saved.buffer], saved.name) : selection
      const listing = listingPlace(thread.listing_id)
      const signatureMarkers = { owner: 'HAMTRY_OWNER_SIGNATURE', tenant: 'HAMTRY_TENANT_SIGNATURE' }
      const { blob, missing } = await fillContractDocx(file, {
        'owner.name': owner,
        'tenant.name': tenant,
        'listing.title': thread.listing_title,
        name: tenant,
        'owner.signature': signatureMarkers.owner,
        'tenant.signature': signatureMarkers.tenant,
        'listing.address': listing?.address || '',
        'rent.amount': String(contractTerms?.rent ?? listing?.price ?? ''),
        'deposit.amount': String(contractTerms?.deposit ?? listing?.depositAmount ?? ''),
        ...(contractTerms && {
          'lease.start_date': contractTerms['lease.start_date'],
          'lease.end_date': contractTerms['lease.end_date'],
          'lease.terms': contractTerms['lease.terms'],
        }),
      })
      const { docxToPrintHtml, contractPreviewHtml } = await import('../../state/document-pdf.js')
      let html = await docxToPrintHtml(await blob.arrayBuffer(), {}, { signatureSlots: true })
      for (const [role, marker] of Object.entries(signatureMarkers)) {
        html = html.replace(
          new RegExp(`${marker}(?:_W(\\d{2,3}))?`, 'g'),
          (_, width = '220') => {
            const saved = contractTerms?.signatures?.[role]
            // saved нь серверт шалгагдсан PNG data URL тул attribute-д шууд орно.
            return saved && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(saved)
              ? `<img data-signature-role="${role}" data-signature-width="${width}" width="${width}" alt="Гарын үсэг" src="${saved}">`
              : `<span data-signature-role="${role}" data-signature-width="${width}">____________________</span>`
          },
        )
      }
      const currentThread = context.lease || chats.find((item) => item.id === selected)
      if (!currentContract(context) || !currentThread) return
      if (mayShowOtherName && !sharedIdentity(currentThread)) {
        contractFeedback.textContent = 'Харилцагчийн мэдээлэл өөрчлөгдсөн байна. Гэрээг дахин сонгоно уу.'
        return
      }
      contractPrint.disabled = true
      contractMissing.textContent = missing.length
        ? `Мэдээлэл дутуу ${missing.length} талбарыг undefined гэж харуулав.`
        : ''
      contractFrame.srcdoc = contractPreviewHtml(html, file.name)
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
      showContractActions()
      const primary = contractPrint.hidden ? contractDone : contractPrint
      primary.focus()
    }
  })
  // Хэлэлцээрийн гэрээнд хоёр тал гарын үсэг зурсны дараа л PDF татна; түүнээс өмнө "Болсон" гарна.
  const showContractActions = () => {
    const signatures = contractTerms?.signatures
    const ready = !contractTerms?.sign || Boolean(signatures?.owner && signatures?.tenant)
    contractPrint.hidden = !ready
    contractDone.hidden = ready
  }
  listen(contractDone, 'click', () => contractDialog.close())
  listen(contractPrint, 'click', async () => {
    const context = contractThread
    if (!currentContract(context) || contractPrint.disabled) return
    const preview = contractFrame.contentDocument
    contractPrint.disabled = true
    contractPrint.textContent = 'PDF бэлдэж байна…'
    try {
      const { renderContractPdf, downloadContractPdf } = await import('../../state/document-pdf.js')
      const pdf = await renderContractPdf(preview)
      if (!currentContract(context) || contractFrame.contentDocument !== preview) return
      downloadContractPdf(pdf, preview.title || 'Гэрээ')
      contractPrint.dispatchEvent(new Event('hamtry-contract-pdf-saved', { bubbles: true }))
    } catch (error) {
      if (currentContract(context)) contractMissing.textContent = error.message || 'PDF үүсгэж чадсангүй.'
    } finally {
      contractPrint.textContent = 'PDF хадгалах'
      if (currentContract(context)) contractPrint.disabled = false
    }
  })
  // Баримт бичгийн editor-т ижил нэртэй товч бий тул зөвхөн чатын гэрээний цонхоос хайна.
  listen(contractDialog.querySelector('[data-contract-sign]'), 'click', () => {
    clearSignature()
    signatureDialog.showModal()
  })
  listen(find('[data-contract-clear]'), 'click', clearSignature)
  for (const eventName of ['pointerdown', 'pointermove']) {
    listen(signatureCanvas, eventName, (event) => {
      const bounds = signatureCanvas.getBoundingClientRect()
      const x = ((event.clientX - bounds.left) * signatureCanvas.width) / bounds.width
      const y = ((event.clientY - bounds.top) * signatureCanvas.height) / bounds.height
      if (eventName === 'pointerdown') {
        signatureCanvas.setPointerCapture(event.pointerId)
        ink.beginPath()
        ink.moveTo(x, y)
        ink.lineWidth = 4
        ink.lineCap = 'round'
        ink.lineTo(x + 0.1, y)
        applySignature.disabled = false
      } else if (signatureCanvas.hasPointerCapture(event.pointerId)) ink.lineTo(x, y)
      else return
      ink.stroke()
    })
  }
  listen(applySignature, 'click', async () => {
    const context = contractThread
    if (!currentContract(context)) return
    const preview = contractFrame.contentDocument
    const thread = chats.find((item) => item.id === selected)
    const role = thread?.owner_id === userId ? 'owner' : 'tenant'
    const slot = preview?.querySelector(`[data-signature-role="${role}"]`)
    if (!slot) {
      signatureFeedback.textContent =
        'Таны гарын үсгийн хүрээ олдсонгүй. Гэрээний editor дээр өөрийн талын хүрээг оруулаад дахин нээнэ үү.'
      signatureFeedback.hidden = false
      return
    }
    const signature = preview.createElement('img')
    signature.alt = `Гарын үсэг · ${root.state.user.get().name}`
    signature.style.maxWidth = '100%'
    signature.src = signatureCanvas.toDataURL('image/png')
    if (contractTerms?.sign) {
      // Хэлэлцээрийн гэрээнд зурсан гарын үсгийг хадгалж, нөгөө талд харагдуулна.
      applySignature.disabled = true
      try {
        await request(contractTerms.sign, { method: 'POST', body: { action: 'sign', signature: signature.src } })
      } catch (error) {
        signatureFeedback.textContent = error.message
        signatureFeedback.hidden = false
        return
      } finally {
        applySignature.disabled = false
      }
      if (!currentContract(context)) return
      contractTerms.signatures = { ...contractTerms.signatures, [role]: signature.src }
      showContractActions()
    }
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
  listen(contractList, 'click', (event) => {
    const id = event.target.closest('[data-contract-id]')?.dataset.contractId
    if (id) void prepareContract(id)
  })
  listen(find('[data-contract-local]'), 'click', () => contractInput.click())
  listen(contractInput, 'change', () => {
    const file = contractInput.files[0]
    contractInput.value = ''
    if (file) void prepareContract(file)
  })
  listen(root, 'hamtry-open-calendar-chat', (event) => {
    if (event.detail) {
      pendingThread = event.detail
      location.hash = 'chat'
    }
  })
  listen(find('.chat-meeting'), 'click', () => {
    meetingForm.reset()
    find('.chat-meeting-error').textContent = ''
    datePicker.reset()
    meeting.showModal()
  })
  listen(find('.chat-meeting-cancel'), 'click', () => meeting.close())
  listen(meetingForm, 'submit', (event) => {
    event.preventDefault()
    const fields = new FormData(meetingForm)
    const choice = datePicker.selection(),
      feedback = find('.chat-meeting-error')
    const place = fields.get('note').trim()
    if (choice.mode === 'flex') {
      if (!choice.flexSummary) {
        feedback.textContent = 'Уулзах боломжтой сараа сонгоно уу.'
        return
      }
      const body = `${meetingPrefix}\n${choice.flexSummary}\nОгноо, цагийг чатад тохиролцоно.${place ? `\nБайршил: ${place}` : ''}`
      void send(
        body,
        () => meeting.close(),
        (message) => {
          feedback.textContent = message
        },
      )
      return
    }
    const date = new Date(`${choice.date}T${fields.get('time')}`)
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      feedback.textContent = 'Ирээдүйн огноо, цаг сонгоно уу.'
      return
    }
    const note =
      place + (choice.tolerance ? `${place ? ' · ' : ''}± ${choice.tolerance} хоног боломжтой` : '')
    feedback.textContent = ''
    if (!selected || busy) return
    const threadId = selected,
      owner = userId
    busy = true
    meetingForm.querySelector('button[type="submit"]').disabled = true
    void request(`/api/v1/chats/${encodeURIComponent(threadId)}/meetings`, {
      method: 'POST',
      body: { startsAt: date.getTime(), note },
    })
      .then(() => {
        if (owner === userId && selected === threadId) {
          meeting.close()
          void load(threadId)
        }
      })
      .catch((error) => {
        if (owner === userId && selected === threadId) feedback.textContent = error.message
      })
      .finally(() => {
        busy = false
        meetingForm.querySelector('button[type="submit"]').disabled = false
      })
  })
  return {
    setVisible(
      visible,
      connected,
      nextUser,
      profileVisible = false,
      securityVisible = false,
      calendarVisible = false,
      notificationsVisible = false,
      escrowVisible = false,
      documentsVisible = false,
      management = null,
    ) {
      if (!visible || nextUser !== userId) blockDialog.close()
      if (contractDialog.open && (nextUser !== userId || (contractThread?.lease ? management !== 'leases' : !visible))) {
        contractDialog.close()
      }
      if (!visible || nextUser !== userId) deals.close()
      const escrow = find('.escrow-screen')
      if (escrowVisible && (escrow.hidden || userId !== nextUser)) void renderEscrow(escrow, nextUser)
      if (!escrowVisible) escrow.replaceChildren()
      escrow.hidden = !escrowVisible
      const wasProfile = page.classList.contains('is-profile')
      page.classList.toggle('is-profile', profileVisible)
      find('.contract-documents').hidden = !documentsVisible
      find('.profile-screen').hidden =
        !profileVisible ||
        securityVisible ||
        calendarVisible ||
        notificationsVisible ||
        escrowVisible ||
        documentsVisible || management !== null
      find('.security-screen').hidden = !securityVisible
      find('.workspace-calendar').hidden = !calendarVisible
      find('.notification-screen').hidden = !notificationsVisible
      for (const link of page.querySelectorAll('[data-workspace]')) {
        if (
          link.dataset.workspace ===
          (management || (documentsVisible
            ? 'documents'
            : escrowVisible
              ? 'escrow'
              : notificationsVisible
                ? 'notifications'
                : calendarVisible
                  ? 'calendar'
                  : securityVisible
                    ? 'security'
                    : profileVisible
                      ? 'profile'
                      : 'chat'))
        )
          link.setAttribute('aria-current', 'page')
        else link.removeAttribute('aria-current')
      }
      const reconnect = userId !== nextUser || ready !== connected
      const changed = reconnect || visible !== (!page.hidden && !wasProfile) || wasProfile !== profileVisible
      page.hidden = !visible && !profileVisible
      if (!changed) return
      revision++
      if (userId !== nextUser) {
        requestOnly = false
        requestToggle.setAttribute('aria-pressed', 'false')
        resetThread()
        attachments.clear()
        retryMessage = undefined
        outgoing = undefined
        pendingThread = null
        messageCache.clear()
        chats = []
        updateDashboardCounts()
        selected = null
        draftListing = null
        input.value = ''
        meeting.close()
        resetThread()
      }
      userId = nextUser
      ready = connected
      if (reconnect) {
        closeSocket()
        connect()
      }
      if (!visible) {
        meeting.close()
        if (userId && reconnect) void sync()
        return
      }
      renderRows()
      if (pendingThread && userId) {
        const id = pendingThread
        pendingThread = null
        if (chats.some((thread) => thread.id === id)) {
          void show(id)
          void sync()
        } else void load(id)
      } else if (pendingListing && userId) void start(pendingListing)
      else if (chats.length) {
        const thread = chats.find((item) => item.id === selected) || chats[0]
        void show(thread.id)
        void sync()
      } else void load()
    },
    openThread(id) {
      pendingListing = null
      if (!page.hidden && !page.classList.contains('is-profile')) {
        void show(id)
        return
      }
      pendingThread = id
      location.hash = 'chat'
    },
    openListing(id, offer = false) {
      pendingPrice = offer ? id : null
      if (!id) return
      pendingListing = id
      if (!page.hidden) void start(id)
    },
  }
}
