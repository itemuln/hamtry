import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'

const labels = { message: 'Шинэ мессеж', inquiry: 'Зарын лавлагаа', publication: 'Зар нийтлэгдсэн' }
const number = new Intl.NumberFormat('mn-MN')

export function analyticsMarkup() {
  return `<section class="dashboard-panel dashboard-analytics" aria-labelledby="analytics-title">
    <h2 id="analytics-title">Зарын үзүүлэлт</h2>
    <form class="analytics-filters">
      <label>Зар<select name="listing"><option value="">Бүх зар</option></select></label>
      <label>Эхлэх өдөр<input name="start" type="date" required></label>
      <label>Дуусах өдөр<input name="end" type="date" required></label>
      <button type="submit">Харах</button>
    </form>
    <p data-analytics-status role="status"></p>
    <dl class="analytics-totals"></dl>
    <details hidden class="analytics-daily"><summary>Өдөр бүрийн үзүүлэлт</summary>
      <table><thead><tr><th scope="col">Огноо</th><th scope="col">Үзэлт</th><th scope="col">Хадгалалт</th><th scope="col">Лавлагаа</th></tr></thead><tbody></tbody></table>
    </details>
    <small>Нэвтэрсэн хүн бүрийн үзэлтийг зар тус бүрд өдөрт нэг удаа тоолно. Өөрийн зарын үзэлт тооцогдохгүй.</small>
  </section>`
}

export function setupAnalytics(root, listen) {
  const section = root.querySelector('.dashboard-analytics'), form = section.querySelector('form')
  const filters = form.elements, totals = section.querySelector('dl'), rows = section.querySelector('tbody')
  const details = section.querySelector('details'), status = section.querySelector('[role="status"]')
  const iso = timestamp => new Date(timestamp).toISOString().slice(0, 10)
  filters.start.value = iso(Date.now() - 29 * 86400000); filters.end.value = iso(Date.now())
  let current
  const clear = () => { totals.replaceChildren(); rows.replaceChildren(); details.hidden = true }
  const load = async () => {
    current?.abort()
    const controller = new AbortController(), { signal } = controller
    current = controller
    const query = new URLSearchParams(new FormData(form))
    status.textContent = 'Уншиж байна…'
    try {
      const { data } = await request(`/api/v1/me/analytics?${query}`, { signal })
      if (signal.aborted) return
      const sum = key => data.daily.reduce((total, day) => total + day[key], 0)
      const views = sum('views'), saves = sum('saves'), inquiries = sum('inquiries')
      const metrics = [
        ['Үзэлт', views], ['Давтагдаагүй зочин', data.uniqueVisitors], ['Хадгалалт', saves], ['Лавлагаа', inquiries],
        ['Үзэлтэд ногдох лавлагаа', views ? `${number.format(Math.round(inquiries / views * 100))}%` : '—'],
      ]
      totals.replaceChildren(...metrics.map(([label, value]) => {
        const box = document.createElement('div'), term = document.createElement('dt'), count = document.createElement('dd')
        term.textContent = label; count.textContent = typeof value === 'number' ? number.format(value) : value
        box.append(term, count); return box
      }))
      rows.replaceChildren(...data.daily.map(item => {
        const row = document.createElement('tr')
        for (const value of [item.day, item.views, item.saves, item.inquiries]) row.insertCell().textContent = value
        return row
      }))
      details.hidden = !data.daily.length
      status.textContent = data.daily.length ? '' : 'Сонгосон хугацаанд бүртгэгдсэн үйлдэл алга.'
    } catch (error) {
      if (!signal.aborted) { clear(); status.textContent = error.message }
    }
  }
  listen(form, 'submit', event => { event.preventDefault(); void load() })
  useEffect(() => {
    const route = root.state.route.get(), advertiser = root.state.user.get()?.advertiser
    section.hidden = !advertiser
    if (advertiser && route.page === 'dashboard' && !route.section) void load()
    else { current?.abort(); clear(); status.textContent = '' }
  })
  useEffect(() => {
    const selected = filters.listing.value, listings = root.state.published.get()
    filters.listing.replaceChildren(new Option('Бүх зар', ''), ...listings
      .filter(item => item.kind === 'rooms').map(item => new Option(item.title, item.id)))
    if ([...filters.listing.options].some(option => option.value === selected)) filters.listing.value = selected
  })
  onCleanup(() => current?.abort())
}

export function notificationMarkup() {
  return `<hamtry-dialog class="notification-dialog" heading="Мэдэгдэл">
    <p data-notification-status role="status"></p><ul class="notification-items"></ul>
    <details class="account-settings notification-settings"><summary>Мэдэгдлийн тохиргоо</summary>
      <div data-notification-preferences></div>
      <button type="button" data-enable-push hidden>Энэ төхөөрөмжид мэдэгдэл авах</button>
      <button type="button" data-disable-push hidden>Энэ төхөөрөмжийн мэдэгдлийг унтраах</button>
      <p data-preference-status role="status"></p>
    </details>
  </hamtry-dialog>`
}

const canPush = () => Boolean(navigator.serviceWorker && window.PushManager && window.Notification)
const currentPush = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription()
async function forgetPush() {
  const sub = await currentPush()
  if (!sub) return
  try { await request('/api/v1/me/push-device', { method: 'DELETE', body: { endpoint: sub.endpoint } }) }
  finally { await sub.unsubscribe() }
}

export function setupNotifications(root, { listen, user, openChat, onLogin }) {
  const dialog = root.querySelector('.notification-dialog'), list = dialog.querySelector('ul')
  const unread = root.querySelector('[data-notification-count]'), bell = root.querySelector('.dashboard-icon-button[data-notifications]')
  const status = dialog.querySelector('[data-notification-status]')
  const settings = dialog.querySelector('.notification-settings')
  const fields = dialog.querySelector('[data-notification-preferences]')
  const enable = dialog.querySelector('[data-enable-push]'), disable = dialog.querySelector('[data-disable-push]')
  const preferenceStatus = dialog.querySelector('[data-preference-status]')
  let account, controller, pushKey
  const refresh = async () => {
    if (!account || document.hidden) return
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    try {
      const { data } = await request('/api/v1/me/notifications', { signal })
      if (signal.aborted) return
      unread.textContent = String(data.unread)
      bell.setAttribute('aria-label', `Мэдэгдэл · ${data.unread} уншаагүй`)
      if (!dialog.open) return
      status.textContent = data.items.length ? '' : 'Одоогоор мэдэгдэл алга.'
      list.replaceChildren(...data.items.map(item => {
        const row = document.createElement('li'), button = document.createElement('button')
        button.type = 'button'
        button.textContent = `${labels[item.kind]}${item.title ? ' · ' + item.title : ''}`
        button.classList.toggle('notification-unread', !item.readAt)
        button.addEventListener('click', async () => {
          const owner = account
          try {
            await request(`/api/v1/me/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PUT' })
            if (owner !== account) return
            dialog.close()
            if (item.chatId) openChat(item.chatId)
            else if (item.listingId) location.hash = `listing/${encodeURIComponent(item.listingId)}`
            void refresh()
          } catch (error) { if (owner === account) status.textContent = error.message }
        })
        row.append(button); return row
      }))
    } catch (error) { if (!signal.aborted && dialog.open) status.textContent = error.message }
  }
  const updatePushButtons = async () => {
    const subscribed = canPush() && Boolean(await currentPush())
    enable.hidden = !canPush() || !pushKey || subscribed
    disable.hidden = !subscribed
  }
  listen(settings, 'toggle', () => {
    if (!settings.open || !account) return
    const owner = account
    void request('/api/v1/me/notification-preferences').then(async ({ data }) => {
      if (owner !== account) return
      pushKey = data.pushKey
      fields.replaceChildren(...data.categories.map(item => {
        const group = document.createElement('fieldset'), legend = document.createElement('legend')
        legend.textContent = labels[item.kind]
        group.append(legend)
        for (const [key, label, available] of [
          ['inApp', 'Апп дотор', true], ['email', 'И-мэйл', data.emailAvailable], ['push', 'Хөтөч', canPush() && Boolean(pushKey)],
        ]) {
          const field = document.createElement('label'), input = document.createElement('input')
          input.type = 'checkbox'; input.checked = item[key]; input.disabled = !available
          field.append(input, label); group.append(field)
          input.addEventListener('change', async () => {
            const previous = item[key]
            item[key] = input.checked
            for (const control of group.elements) control.toggleAttribute('aria-busy', true)
            group.disabled = true
            try {
              const { inApp, email, push } = item
              await request(`/api/v1/me/notification-preferences/${item.kind}`, { method: 'PUT', body: { inApp, email, push } })
              if (owner === account) preferenceStatus.textContent = 'Тохиргоо хадгалагдлаа.'
            } catch (error) {
              item[key] = previous; input.checked = previous
              if (owner === account) preferenceStatus.textContent = error.message
            } finally { group.disabled = false; for (const control of group.elements) control.removeAttribute('aria-busy') }
          })
        }
        return group
      }))
      await updatePushButtons()
    }).catch(error => { if (owner === account) preferenceStatus.textContent = error.message })
  })
  listen(enable, 'click', async () => {
    const owner = account
    enable.disabled = true
    try {
      if (await Notification.requestPermission() !== 'granted') throw new Error('Хөтчийн мэдэгдлийн зөвшөөрөл хэрэгтэй.')
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration?.active || owner !== account) throw new Error('Хуудсаа дахин ачаалаад оролдоно уу.')
      const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey })
      try {
        if (owner !== account) throw new Error('Нэвтрэх шаардлагатай.')
        await request('/api/v1/me/push-device', { method: 'PUT', body: { endpoint: sub.endpoint, keys: sub.toJSON().keys } })
      } catch (error) { await sub.unsubscribe(); throw error }
      preferenceStatus.textContent = 'Авах мэдэгдлийн төрлөө сонгоно уу.'
      await updatePushButtons()
    } catch (error) { if (owner === account) preferenceStatus.textContent = error.message }
    finally { enable.disabled = false }
  })
  listen(disable, 'click', async () => {
    try { await forgetPush() }
    catch (error) { preferenceStatus.textContent = error.message }
    finally { await updatePushButtons() }
  })
  for (const button of root.querySelectorAll('[data-notifications]')) listen(button, 'click', () => {
    if (!account) { onLogin(); return }
    button.closest('[popover]')?.hidePopover()
    status.textContent = 'Уншиж байна…'
    dialog.showModal()
    void refresh()
  })
  listen(root, 'hamtry-notifications-changed', () => void refresh())
  listen(document, 'visibilitychange', () => void refresh())
  useEffect(() => {
    const id = user.get()?.id
    if (account === id) return
    account = id
    controller?.abort()
    dialog.close(); settings.open = false
    list.replaceChildren(); fields.replaceChildren()
    unread.textContent = '0'; preferenceStatus.textContent = ''; pushKey = null
    if (account) void refresh()
  })
  const timer = setInterval(refresh, 60000)
  onCleanup(() => { clearInterval(timer); controller?.abort() })
  return forgetPush
}
