import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'
import { notificationPopoverMarkup, setupNotificationCenter } from './notification-center.js'

const number = new Intl.NumberFormat('mn-MN')

export function analyticsMarkup() {
  return `<section class="dashboard-panel dashboard-analytics" aria-labelledby="analytics-title">
    <h2 id="analytics-title">Зарын үзүүлэлт</h2>
    <form class="analytics-filters" hidden>
      <label>Зар<select name="listing"><option value="">Бүх зар</option></select></label>
      <label>Эхлэх өдөр<input name="start" type="date" required></label>
      <label>Дуусах өдөр<input name="end" type="date" required></label>
      <button type="submit">Харах</button>
    </form>
    <p data-analytics-status role="status"></p>
    <div class="dashboard-empty analytics-empty" hidden><strong>Одоогоор үзүүлэлт алга</strong><p>Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана.</p></div>
    <dl class="analytics-totals"></dl>
    <details hidden class="analytics-daily"><summary>Өдөр бүрийн үзүүлэлт</summary>
      <table><thead><tr><th scope="col">Огноо</th><th scope="col">Үзэлт</th><th scope="col">Хадгалалт</th><th scope="col">Лавлагаа</th></tr></thead><tbody></tbody></table>
    </details>
  </section>`
}

export function setupAnalytics(root, listen) {
  const section = root.querySelector('.dashboard-analytics'), form = section.querySelector('form')
  const filters = form.elements, totals = section.querySelector('dl'), rows = section.querySelector('tbody')
  const details = section.querySelector('details'), status = section.querySelector('[role="status"]')
  const empty = section.querySelector('.analytics-empty')
  const iso = timestamp => new Date(timestamp).toISOString().slice(0, 10)
  filters.start.value = iso(Date.now() - 29 * 86400000); filters.end.value = iso(Date.now())
  let current
  const clear = () => { totals.replaceChildren(); rows.replaceChildren(); details.hidden = true }
  const load = async () => {
    current?.abort()
    const controller = new AbortController(), { signal } = controller
    current = controller
    const query = new URLSearchParams(new FormData(form))
    empty.hidden = true
    form.hidden = true
    empty.querySelector('p').textContent = 'Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана.'
    status.textContent = 'Уншиж байна…'
    try {
      const { data } = await request(`/api/v1/me/analytics?${query}`, { signal })
      if (signal.aborted) return
      const sum = key => data.daily.reduce((total, day) => total + day[key], 0)
      const views = sum('views'), saves = sum('saves'), inquiries = sum('inquiries')
      if (!views && !saves && !inquiries && !data.uniqueVisitors) {
        clear(); status.textContent = ''; empty.hidden = false; return
      }
      form.hidden = false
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
      if (!signal.aborted) { clear(); form.hidden = false; status.textContent = error.message }
    }
  }
  listen(form, 'submit', event => { event.preventDefault(); if (root.state.user.get()?.advertiser) void load() })
  useEffect(() => {
    const route = root.state.route.get(), user = root.state.user.get(), advertiser = user?.advertiser
    if (advertiser && route.page === 'dashboard' && !route.section) void load()
    else { current?.abort(); clear(); form.hidden = true; status.textContent = ''; empty.hidden = Boolean(advertiser) || route.page !== 'dashboard' || Boolean(route.section); empty.querySelector('p').textContent = user ? 'Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана.' : 'Үзүүлэлтээ харахын тулд нэвтэрнэ үү.' }
  })
  useEffect(() => {
    const selected = filters.listing.value, listings = root.state.published.get()
    filters.listing.replaceChildren(new Option('Бүх зар', ''), ...listings
      .filter(item => item.kind === 'rooms').map(item => new Option(item.title, item.id)))
    if ([...filters.listing.options].some(option => option.value === selected)) filters.listing.value = selected
  })
  onCleanup(() => current?.abort())
}

export const notificationMarkup = notificationPopoverMarkup

const canPush = () => Boolean(navigator.serviceWorker && window.PushManager && window.Notification)
const currentPush = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription()
async function forgetPush() {
  const sub = await currentPush()
  if (!sub) return
  try { await request('/api/v1/me/push-device', { method: 'DELETE', body: { endpoint: sub.endpoint } }) }
  finally { await sub.unsubscribe() }
}

export function setupNotifications(root, options) {
  return setupNotificationCenter(root, { ...options, disconnectPush: forgetPush, canPush, currentPush })
}
