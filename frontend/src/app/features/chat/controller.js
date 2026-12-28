import { setupManagement } from '../workspace/organisms/management/management.js'
import { setupContracts } from './organisms/contract-dialog/contracts.js'
import { setupConversations } from './organisms/conversation-list/conversations.js'
import { createMessageRenderer } from './organisms/chat-thread/messages.js'
import { setupRequests } from './organisms/chat-request/requests.js'
import { setupAgreements, renderEscrow } from './organisms/agreements/index.js'
import { decisionButton } from './atoms/decision-button/decision.js'
import { setupDocuments } from '../documents/organisms/contract-documents/contract-documents.js'
import { setupRail } from '../workspace/organisms/rail/workspace-rail.js'
import { setupAttachments } from './organisms/chat-composer/attachments.js'
import { postMessage, withOlder } from './service.js'
import { setupMeetingPicker } from './molecules/meeting-picker/meeting-picker.js'
import { setupWorkspaceCalendar } from '../workspace/organisms/calendar/workspace-calendar.js';
import { onCleanup } from '@hamtry/library'
import { request, accountCache } from '../../shared/http/client.js'

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toLocaleUpperCase()
const meetingPrefix = 'Уулзалтын санал'
export { chatMarkup } from "./templates/chat.js"

export function setupChat(root, listen) {
  setupWorkspaceCalendar(root)
  const page = root.querySelector('.provider-chat')
  const find = (selector) => page.querySelector(selector)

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
    history = [],
    more = false,
    loaded = false,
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
  // Өөр чат руу шилжсэний дараа илгээлт нь амжилтгүй болсон текст, чат тус бүрээр.
  const unsent = new Map()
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
  const session = {
    get userId() { return userId },
    get chats() { return chats },
    get selected() { return selected },
    get draftListing() { return draftListing },
    unsent,
  }
  const { changeConsent, gate, isRoommateSeeker, consentFor, sharedIdentity, peerPhoto, displayName } =
    setupRequests({ session, page, find, updateDashboardCounts: () => updateDashboardCounts(),
      status: message => status(message), selectRequests: value => selectRequests(value), show: id => show(id) })
  const rail = find('.chat-app-rail'), toggle = find('.workspace-toggle')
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
      confirmVisible()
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

  const blockDialog = find('.chat-peer-block-dialog')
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
  const addMessage = createMessageRenderer({ session, root, list, deals, status, show: id => show(id), meetingPrefix })
  const { selectRequests, renderRows, savedRows, rows } = setupConversations({
    session, root, page, find, listen, initials, isRoommateSeeker,
    consentFor, peerPhoto, displayName, readTimes, updateDashboardCounts,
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
    if (document.hidden || page.hidden || page.classList.contains('is-profile')) return
    markRead(thread)
    renderRows()
    realtime('presence')
    const incoming = messages.findLast((item) => item.sender_id !== userId)
    if (incoming && incoming.created_at > (thread.read_at || 0)) realtime('read', { messageId: incoming.id })
  }
  // Tab далд эсвэл socket тасарсан үед ирсэн мессежийг дэлгэц дээр гармагц уншсанд тооцно.
  const confirmVisible = () => {
    const thread = chats.find((item) => item.id === selected)
    if (thread && renderedThread?.id === selected) confirmRead(thread, history)
  }
  const showMissing = () => {
    revision++
    resetThread()
    status('Энэ чат олдсонгүй. Жагсаалтаас чатаа сонгоно уу.')
  }
  const renderThread = (thread, latest, prepended = false) => {
    const same = renderedThread?.id === thread.id
    const { scrollTop, scrollHeight, clientHeight } = list
    const stick = !prepended && (!same || scrollHeight - scrollTop - clientHeight < 80)
    const messages = same ? withOlder(history, latest) : latest
    if (!same || !history.some((item) => item.id === latest[0]?.id)) more = latest.length === 100
    history = messages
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
    if (more) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chat-secondary chat-older'
      button.textContent = 'Өмнөх мессежүүд'
      button.addEventListener('click', async () => {
        const before = history[0].id
        button.disabled = true
        try {
          const { data } = await request(
            `/api/v1/chats/${encodeURIComponent(id)}/messages?before=${encodeURIComponent(before)}`,
          )
          if (renderedThread?.id !== id || history[0]?.id !== before) return
          history = [...data, ...history]
          more = data.length === 100
          renderThread(chats.find((item) => item.id === id) || thread, history, true)
        } catch (error) {
          if (button.isConnected) {
            status(error.message)
            button.disabled = false
          }
        }
      })
      list.prepend(button)
    }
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
    // Хуучин мессеж уншиж байхад шинэ мессеж байрлалыг нь хөдөлгөхгүй.
    list.scrollTop = stick ? list.scrollHeight : prepended ? scrollTop + list.scrollHeight - scrollHeight : scrollTop
  }
  const show = async (id) => {
    const thread = chats.find((item) => item.id === id)
    if (!thread) return
    if (selected !== id) {
      blockDialog.close()
      attachments.clear()
      input.value = unsent.get(id) || ''
      unsent.delete(id)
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
      loaded = true
      renderRows()
      // Хүссэн чат олдоогүй бол өөр хүний чатыг орлуулж нээхгүй.
      const next = preferredId ? chats.find((thread) => thread.id === preferredId) : chats[0]
      if (next) await show(next.id)
      else if (preferredId) showMissing()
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
      loaded = true
      renderRows()
      if (page.hidden || page.classList.contains('is-profile')) {
        const thread = chats.find((item) => item.id === selected) || chats[0]
        if (thread && !thread.blocked && !messageCache.has(thread.id)) {
          const { data: messages } = await request(`/api/v1/chats/${encodeURIComponent(thread.id)}/messages`)
          if (userId === owner && !messageCache.has(thread.id)) cacheMessages(thread.id, messages)
        }
        return
      }
      if (pendingListing) {
        void start(pendingListing)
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
        if (selected) {
          messageCache.delete(selected)
          showMissing()
        } else if (chats.length) void show(chats[0].id)
        else {
          revision++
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
      } else if (owner === userId && pendingListing && !page.hidden) status(error.message)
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
        confirmVisible()
        void sync()
      }
    }
    connection.onmessage = ({ data }) => {
      if (socket !== connection) return
      if (data === 'changed') {
        accountCache.invalidate(owner, ['/api/v1/chats/meetings', '/api/v1/chats/leases', '/api/v1/chats/escrows', '/api/v1/chats/blocks', '/api/v1/me/notifications'])
        void sync()
        if (!find('.escrow-screen').hidden) void renderEscrow(find('.escrow-screen'), owner)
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
    if (!loaded) {
      // Жагсаалт ирэхээс өмнө ноорог нээвэл өмнөх чат хоосон мэт харагдана; sync дуусмагц үргэлжилнэ.
      pendingListing = listingId
      revision++
      selected = null
      resetThread()
      status('Харилцан яриаг ачаалж байна…')
      void sync()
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
      if (thread && data.created_at >= (thread.last_at || 0)) {
        thread.last_message = data.body
        thread.last_at = data.created_at
        thread.last_sender_id = userId
      }
      if (thread && selected === threadId && !page.hidden && !page.classList.contains('is-profile')) {
        revision++
        renderThread(thread, messages)
        onSuccess()
        // Илгээж байх хооронд ирсэн хариуг show() алгассан тул дахин уншина.
        void show(threadId)
      }
      renderRows()
    } catch (error) {
      if (outgoing !== pending) return
      outgoing = undefined
      if (userId !== owner) return
      if (selected === threadId) {
        const thread = chats.find((item) => item.id === threadId)
        if (thread) {
          revision++
          renderThread(thread, messageCache.get(threadId) || [])
          await show(threadId)
          if (userId !== owner) return
        }
      }
      if (selected === threadId) onError(error.message)
      else {
        unsent.set(threadId, body)
        renderRows()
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
        input.value = [body, input.value].filter(Boolean).join('\n')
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
  const { contractDialog, showContracts, closeTools, isLeaseContract } = setupContracts({
    session, root, page, find, listen, deals, sharedIdentity, status, listingPlace,
  })
  listen(root, 'hamtry-open-calendar-chat', (event) => {
    if (event.detail) {
      pendingListing = null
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
      if (contractDialog.open && (nextUser !== userId || (isLeaseContract() ? management !== 'leases' : !visible))) {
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
      find('.security-screen').hidden = !securityVisible
      find('.workspace-calendar').hidden = !calendarVisible
      find('.notification-screen').hidden = !notificationsVisible
      const profileTab = management === 'leases' ? 'leases'
        : notificationsVisible ? 'notifications'
        : calendarVisible ? 'calendar'
        : profileVisible && !securityVisible && !escrowVisible && !documentsVisible && !management ? 'profile' : null
      const tabs = find('.profile-tabs')
      tabs.hidden = !profileTab
      find('.profile-screen').hidden = !profileTab
      find('[data-about-tab]').hidden = profileTab !== 'profile'
      const managementPanel = find('.management')
      const host = management === 'leases' ? find('.profile-tab-content') : find('.chat-shell')
      if (managementPanel.parentElement !== host) host.append(managementPanel)
      page.classList.toggle('has-profile-tabs', Boolean(profileTab))
      for (const link of tabs.querySelectorAll('[data-profile-tab]')) {
        if (link.dataset.profileTab === profileTab) link.setAttribute('aria-current', 'page')
        else link.removeAttribute('aria-current')
      }
      const activeWorkspace = profileTab ? 'profile' : management || (documentsVisible
        ? 'documents' : escrowVisible ? 'escrow' : securityVisible ? 'security' : 'chat')
      for (const link of page.querySelectorAll('[data-workspace]')) {
        if (link.dataset.workspace === activeWorkspace) link.setAttribute('aria-current', 'page')
        else link.removeAttribute('aria-current')
      }
      const reconnect = userId !== nextUser || ready !== connected
      const changed = reconnect || visible !== (!page.hidden && !wasProfile) || wasProfile !== profileVisible
      page.hidden = !visible && !profileVisible
      if (!changed) return
      revision++
      if (userId !== nextUser) {
        selectRequests(false)
        resetThread()
        attachments.clear()
        retryMessage = undefined
        outgoing = undefined
        pendingThread = null
        messageCache.clear()
        unsent.clear()
        loaded = false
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
        if (chats.some(thread => thread.id === id)) void show(id)
        else void load(id)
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
