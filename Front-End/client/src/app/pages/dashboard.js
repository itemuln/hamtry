import brandHome from '../assets/dashboard/brand-home.svg'
import searchIcon from '../assets/dashboard/search.svg'
import bellIcon from '../assets/dashboard/bell.svg'
import plusIcon from '../assets/dashboard/plus.svg'
import { viewingsMarkup, setupAttention, characterMarkup, meetings, people } from './dashboard-attention.js'
import { analyticsMarkup, setupAnalytics } from './activity.js'
import { verificationMarkup, setupVerification } from './selfie-verification.js'
import { calendarGrid } from '../state/model.js'
import { rentalRequests, requestedListing } from '../state/dashboard-requests.js'
import { meetingSheetMarkup, setupMeetingSheet } from './meeting-sheet.js'
import { requestDetailsMarkup, setupRequestDetails, updateRequestRows } from './request-details.js'
import { documentsMarkup, setupDocuments } from './contract-documents.js'
import { useEffect } from '@hamtry/library'
import { request } from '../state/api.js'

const icon = (src, alt = '') => `<img src="${src}" alt="${alt}">`


export function dashboardMarkup() {
  return `<section class="provider-dashboard" id="dashboard-top" aria-label="Миний зарууд" tabindex="-1" hidden>
    <header class="dashboard-mobile-header"><a href="#rooms">hamtry</a></header>
    <div class="dashboard-layout">
      <div class="dashboard-workspace">
        <header class="dashboard-utility"><a class="dashboard-brand" href="#rooms">${icon(brandHome)}<span>hamtry</span></a><hamtry-navbar class="provider-navbar" label="Түрээслүүлэгчийн үндсэн цэс"></hamtry-navbar><button class="dashboard-icon-button" type="button" data-notifications aria-label="Мэдэгдэл">${icon(bellIcon)}<span class="dashboard-count" data-notification-count>0</span></button><button class="dashboard-profile" type="button" data-dashboard-profile>Миний орон зай</button><button class="dashboard-menu-toggle" type="button" aria-label="Цэс" aria-haspopup="dialog" aria-controls="header-menu" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></header>
        <div class="dashboard-home-panel" data-provider-section="home"><div class="dashboard-heading"><label class="dashboard-search">${icon(searchIcon)}<span class="sr-only">Зар, хүсэлт хайх</span><input type="search" placeholder="Зар, хүсэлт, хүн хайх…"></label><hamtry-button class="dashboard-add" data-dashboard-publish>${icon(plusIcon)}Шинэ зар нэмэх</hamtry-button></div>
        <div class="dashboard-metrics" aria-label="Товч мэдээлэл"><article><strong>Идэвхтэй зар</strong><b data-listing-count>0</b><small data-listing-summary></small></article><article class="dashboard-metric-new-requests"><strong>Шинэ хүсэлт</strong><b data-request-count>0</b><small data-request-summary>Хүсэлт алга</small></article><article class="dashboard-metric-unread-messages"><strong>Чат</strong><b data-chat-count-summary>0</b><small><a href="#chat">Харилцан яриа харах</a></small></article></div>
        <section class="dashboard-panel dashboard-first-listing" hidden>
          <h2>Анхны зараа бэлдэх</h2>
          <p>Өрөөний байршил, түрээс, зургаа нэмээд нооргоор хадгалаарай. Баталгаажуулалтаа дуусгаад нийтэлнэ.</p>
          <hamtry-button data-dashboard-publish>Зар бэлдэх</hamtry-button>
        </section>
        ${analyticsMarkup()}
        <div class="dashboard-columns"><div class="dashboard-main-column">
          <section class="dashboard-panel dashboard-listings" id="dashboard-listings" aria-labelledby="dashboard-listings-title"><div class="dashboard-panel-heading"><h2 id="dashboard-listings-title">Миний зарууд</h2><button type="button" data-listings-all>Бүгдийг харах</button></div><div class="dashboard-filters" role="group" aria-label="Зарын төлөв"><hamtry-chip selected data-filter="all">Бүгд <span data-all-count>0</span></hamtry-chip><hamtry-chip data-filter="active">Идэвхтэй <span data-active-count>0</span></hamtry-chip><hamtry-chip data-filter="draft">Ноорог <span data-draft-count>0</span></hamtry-chip></div><ul class="dashboard-draft-list"></ul><p class="dashboard-map-hint">Газрын зураг дээрх тэмдэг дээр дарж зарыг харна.</p><hamtry-immersive-map class="dashboard-property-map" embedded aria-label="Миний заруудын газрын зураг"></hamtry-immersive-map><p class="dashboard-empty" hidden>Илэрц олдсонгүй.</p></section>

          <section class="dashboard-panel dashboard-inquiries" id="dashboard-inquiries" aria-labelledby="dashboard-inquiries-title"><div class="dashboard-panel-heading"><h2 id="dashboard-inquiries-title" tabindex="-1">Хариу хүлээсэн хүсэлтүүд <span class="dashboard-count" data-request-count>0</span></h2><button type="button" data-requests-all>Бүгдийг харах</button></div><div class="dashboard-inquiry-list">${rentalRequests.map(request => { const person = people.find(person => person.id === request.person); return `<div class="dashboard-inquiry" data-request-id="${request.id}">${characterMarkup(person.id)}<span class="dashboard-inquiry-name"><strong>${person.name}</strong><small>${requestedListing(person.id, []).title}</small><small data-inquiry-state>Хариу хүлээж байна</small></span><time>${request.received}</time><hamtry-button variant="outline" data-request-open="${request.id}">Хариу өгөх</hamtry-button></div>` }).join('')}</div><p class="dashboard-request-empty" role="status" hidden></p></section>
        </div><div class="dashboard-side-column">
          <section class="dashboard-panel dashboard-calendar" aria-label="Уулзалтын хуанли"><div class="dashboard-calendar-head"><h2></h2><div><button type="button" data-month="-1" aria-label="Өмнөх сар">‹</button><button type="button" data-month="1" aria-label="Дараах сар">›</button></div></div><div class="dashboard-weekdays"><span>Да</span><span>Мя</span><span>Лх</span><span>Пү</span><span>Ба</span><span>Бя</span><span>Ня</span></div><div class="dashboard-days"></div><hamtry-button class="dashboard-schedule" data-meeting-open>＋ &nbsp; Уулзалт товлох</hamtry-button></section>
          ${viewingsMarkup()}
          ${import.meta.env.DEV ? verificationMarkup() : ''}
        </div></div>
        </div>
        ${documentsMarkup()}
        <p class="dashboard-demo-note">Хүсэлт, мессеж, уулзалтын үйлчилгээ тун удахгүй.</p>
      </div>
    </div>
    <footer class="dashboard-footer"><strong>hamtry</strong><nav aria-label="Нэмэлт холбоос"><button type="button" data-demo="Тухай">Тухай</button> · <button type="button" data-demo="Тусламж">Тусламж</button> · <button type="button" data-demo="Аюулгүй байдал">Аюулгүй байдал</button> · <button type="button" data-demo="Нууцлал">Нууцлал</button> · <button type="button" data-demo="Үйлчилгээний нөхцөл">Үйлчилгээний нөхцөл</button></nav><small>© 2026 hamtry.</small></footer>

    ${meetingSheetMarkup()}
    ${requestDetailsMarkup()}
  </section>`
}

function renderCalendar(root, month, chatMeetings = []) {
  const year = month.getFullYear(), index = month.getMonth()
  root.querySelector('.dashboard-calendar-head h2').textContent = `${year} оны ${index + 1} сар`
  const days = root.querySelector('.dashboard-days')
  days.replaceChildren()
  for (const day of calendarGrid(year, index)) {
    const cell = document.createElement('span')
    if (day === null) { days.append(cell); continue }
    cell.textContent = day
    if ([...meetings.map(meeting => meeting.start), ...chatMeetings.map(meeting => new Date(meeting.starts_at))]
      .some(date => date.getFullYear() === year && date.getMonth() === index && date.getDate() === day)) cell.className = 'has-viewing'
    days.append(cell)
  }
}

export function setupDashboard(root, { showPublish, toast, listen }) {
  const dashboard = root.querySelector('.provider-dashboard')
  setupAnalytics(root, listen)
  const navbar = dashboard.querySelector('.provider-navbar')
  navbar.items = [
    { id: 'home', label: 'Нүүр хуудас', icon: 'home', href: '#dashboard' },
    { id: 'documents', label: 'Баримт бичиг', icon: 'document', href: '#dashboard/documents' },
    { id: 'chat', label: 'Чат', icon: 'chat', href: '#chat' },
  ]
  setupDocuments(dashboard, listen)
  let month = new Date()
  let chatMeetings = [], meetingRevision = 0
  let filter = 'all'
  const refreshAttention = setupAttention(dashboard)
  const renderChatMeetings = () => {
    const viewings = dashboard.querySelector('.dashboard-viewings')
    viewings.querySelectorAll('[data-chat-meeting]').forEach(row => row.remove())
    viewings.querySelector(':scope > p').textContent = 'Одоогоор уулзалт товлоогүй байна.'
    for (const entry of chatMeetings) {
      const start = new Date(entry.starts_at)
      const row = document.createElement('article')
      row.className = 'dashboard-viewing'; row.dataset.chatMeeting = entry.id
      const avatar = document.createElement('span'); avatar.className = 'dashboard-character'; avatar.textContent = entry.other_name.slice(0, 1)
      avatar.setAttribute('aria-hidden', 'true')
      const copy = document.createElement('div'); copy.className = 'dashboard-viewing-copy'
      const status = document.createElement('span'); status.className = 'dashboard-meeting-status'; status.textContent = 'Зөвшөөрсөн'
      const name = document.createElement('strong'); name.textContent = entry.other_name
      const time = document.createElement('time'); time.dateTime = start.toISOString()
      time.textContent = `${start.toLocaleDateString('mn-MN', { month: 'numeric', day: 'numeric' })} · ${start.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false })}`
      const listing = document.createElement('small'); listing.textContent = entry.listing_title
      copy.append(status, name, time, listing)
      if (entry.note) { const note = document.createElement('small'); note.textContent = entry.note; copy.append(note) }
      row.append(avatar, copy)
      viewings.insertBefore(row, viewings.querySelector(':scope > p'))
    }
    viewings.querySelector(':scope > p').hidden = Boolean(meetings.length || chatMeetings.length)
    renderCalendar(dashboard, month, chatMeetings)
  }
  const loadChatMeetings = async () => {
    const current = ++meetingRevision, user = root.state.user.get()?.id
    if (!user) { chatMeetings = []; renderChatMeetings(); return }
    try {
      const { data } = await request('/api/v1/chats/meetings')
      if (current !== meetingRevision || root.state.user.get()?.id !== user) return
      chatMeetings = data
      if (data.length) month = new Date(data[0].starts_at)
      renderChatMeetings()
    } catch {
      if (current !== meetingRevision) return
      chatMeetings = []
      renderChatMeetings()
      dashboard.querySelector('.dashboard-viewings > p').textContent = 'Уулзалтын мэдээлэл ачаалж чадсангүй.'
    }
  }
  useEffect(() => {
    const route = root.state.route.get(), user = root.state.user.get()
    if (route.page === 'dashboard' && (!route.section || route.section === 'home') && user) void loadChatMeetings()
    else if (!user) { meetingRevision++; chatMeetings = []; renderChatMeetings() }
  })
  listen(root, 'hamtry-meetings-changed', () => {
    if (root.state.route.get().page === 'dashboard') void loadChatMeetings()
  })
  setupRequestDetails(root, { listen, onDecision: refreshAttention })
  setupMeetingSheet(dashboard, {
    listen,
    getListings: () => root.state.published.get(),
    onScheduled: meeting => {
      const row = dashboard.querySelector('.dashboard-viewing').cloneNode(true)
      row.dataset.meeting = meetings.length - 1
      const character = dashboard.querySelector(`.meeting-contact [data-person="${meeting.person}"]`).cloneNode(true)
      row.querySelector('.dashboard-character').replaceWith(character)
      row.querySelector('strong').textContent = people.find(person => person.id === meeting.person).name
      const time = row.querySelector('time')
      const clock = date => date.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false })
      time.dateTime = meeting.start.toISOString()
      time.textContent = `${meeting.start.toLocaleDateString('mn-MN', { month: 'numeric', day: 'numeric' })} · ${clock(meeting.start)} – ${clock(new Date(meeting.start.getTime() + meeting.duration * 60000))}`
      row.querySelector('small').textContent = meeting.listing
      if (meeting.note) {
        const note = document.createElement('small'); note.className = 'dashboard-meeting-note'; note.textContent = meeting.note
        row.querySelector('.dashboard-viewing-copy').append(note)
      }
      const viewings = dashboard.querySelector('.dashboard-viewings')
      viewings.insertBefore(row, viewings.querySelector(':scope > p'))
      month = new Date(meeting.start.getFullYear(), meeting.start.getMonth(), 1)
      renderCalendar(dashboard, month, chatMeetings)
      refreshAttention()
      toast('Уулзалт товлогдлоо. Хуанлид нэмэгдлээ.')
    },
  })
  if (import.meta.env.DEV) setupVerification(root, listen)
  renderCalendar(dashboard, month, chatMeetings)
  for (const button of dashboard.querySelectorAll('[data-month]')) listen(button, 'click', () => {
    month = new Date(month.getFullYear(), month.getMonth() + Number(button.dataset.month), 1)
    renderCalendar(dashboard, month, chatMeetings)
  })
  for (const button of dashboard.querySelectorAll('[data-dashboard-publish]')) listen(button, 'click', () => showPublish())
  for (const button of dashboard.querySelectorAll('[data-dashboard-profile]')) listen(button, 'click', () => { location.hash = 'profile' })
  for (const button of dashboard.querySelectorAll('[data-dashboard-scroll]')) listen(button, 'click', () => {
    const target = dashboard.querySelector(`#${button.dataset.dashboardScroll}`)
    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
    target.querySelector('h2')?.focus({ preventScroll: true })
  })
  for (const button of dashboard.querySelectorAll('[data-demo]')) listen(button, 'click', () => toast(`${button.dataset.demo}: демо мэдээлэл; бодит үйлчилгээ холбогдоогүй.`))
  for (const chip of dashboard.querySelectorAll('[data-filter]')) listen(chip, 'hamtry-toggle', () => {
    filter = chip.dataset.filter
    for (const item of dashboard.querySelectorAll('[data-filter]')) item.selected = item === chip
    updateDashboard(root, root.state.published.get(), filter)
  })
  listen(dashboard.querySelector('[data-listings-all]'), 'click', () => {
    filter = 'all'
    for (const item of dashboard.querySelectorAll('[data-filter]')) item.selected = item.dataset.filter === 'all'
    updateDashboard(root, root.state.published.get(), filter)
  })
  listen(dashboard.querySelector('.dashboard-search input'), 'input', () => updateDashboard(root, root.state.published.get(), filter))
}

export function updateDashboard(root, published, filter = root.querySelector('.dashboard-filters [selected]')?.dataset.filter || 'all') {
  const dashboard = root.querySelector('.provider-dashboard')
  const section = root.state.route.get().section || 'home'
  for (const panel of dashboard.querySelectorAll('[data-provider-section]')) panel.hidden = panel.dataset.providerSection !== section
  dashboard.querySelector('.provider-navbar').active = section
  const entries = published.filter(item => item.kind === 'rooms' && item.status !== 'archived').map(item => ({ ...item, detail: item.district }))
  dashboard.querySelector('.dashboard-first-listing').hidden = !root.state.user.get()?.advertiser || entries.length > 0
  dashboard.querySelector('[data-listing-count]').textContent = String(entries.filter(item => item.status === 'published').length)
  dashboard.querySelector('[data-all-count]').textContent = entries.length
  dashboard.querySelector('[data-active-count]').textContent = entries.filter(item => item.status === 'published').length
  dashboard.querySelector('[data-draft-count]').textContent = entries.filter(item => item.status === 'draft').length
  dashboard.querySelector('[data-listing-summary]').textContent = `${entries.filter(item => item.status === 'draft').length} ноорог`
  const query = dashboard.querySelector('.dashboard-search input').value.trim().toLocaleLowerCase('mn')
  const visible = entries.filter(item => (filter === 'all' || item.status === (filter === 'active' ? 'published' : 'draft')) && `${item.title} ${item.detail}`.toLocaleLowerCase('mn').includes(query))
  const drafts = dashboard.querySelector('.dashboard-draft-list')
  drafts.replaceChildren(...visible.map(item => {
    const row = document.createElement('li')
    const title = document.createElement('span'), actions = document.createElement('span')
    actions.className = 'dashboard-listing-actions'
    title.textContent = `${item.title} · ${item.status === 'draft' ? 'Ноорог' : 'Нийтэлсэн'}`
    const edit = document.createElement('hamtry-button')
    edit.dataset.editListing = item.id
    edit.setAttribute('variant', 'outline')
    edit.textContent = 'Засах'
    actions.append(edit)
    if (item.status === 'draft') {
      const publish = document.createElement('hamtry-button')
      publish.dataset.submitDraft = item.id
      publish.setAttribute('variant', 'outline')
      publish.textContent = 'Нийтлэх'
      actions.append(publish)
    }
    row.append(title, actions)
    return row
  }))
  drafts.hidden = !drafts.childElementCount

  updateRequestRows(dashboard)
  const map = dashboard.querySelector('.dashboard-property-map')
  map.listings = visible
  map.hidden = visible.length === 0
  dashboard.querySelector('.dashboard-map-hint').hidden = visible.length === 0
  dashboard.querySelector('.dashboard-empty').hidden = visible.length > 0
}
