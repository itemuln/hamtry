import { useEffect } from '@hamtry/library'
import { request, accountCache } from '../../../../shared/http/client.js'
import { money } from '../../../../shared/format/money.js'
import { emptyGuide } from '../../molecules/empty-guide/empty-guide.js'
import { loadingSkeleton } from '../../../../shared/molecules/loading-skeleton/loading-skeleton.js'
import './management.css'

export const managementMarkup = () => `
<section class="management" hidden>
  <div class="manage-wrap">
    <div data-block-screen hidden><h1>Блоклосон хэрэглэгчид</h1><div data-block-list></div></div>
    <div data-lease-screen hidden><h1>Миний гэрээнүүд</h1><div data-lease-list></div></div>
    <p role="status"></p>
    <button class="chat-primary" data-manage-login hidden>Нэвтрэх</button>
  </div>
  <hamtry-dialog class="chat-block-dialog"><form></form></hamtry-dialog>
</section>`

function node(tag, text, cls) {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}
function button(label, run, cls = 'chat-secondary') {
  const el = node('button', label, cls)
  el.type = 'button'
  el.onclick = run
  return el
}

function dialogButton(label, variant, type = 'button') {
  const el = node('hamtry-button', label)
  el.setAttribute('type', type)
  el.setAttribute('size', 'sm')
  el.setAttribute('variant', variant)
  return el
}

export function setupManagement(root, listen, openLease) {
  const screen = root.querySelector('.management')
  const find = (selector) => screen.querySelector(selector)
  const dialog = find('hamtry-dialog'),
    form = find('form'),
    status = find('[role=status]')
  const login = find('[data-manage-login]')
  listen(login, 'click', () => root.querySelector('.profile-dialog').showModal())
  let controller, reload
  const close = () => dialog.close()
  function ask(title, description, label, submit) {
    dialog.setAttribute('heading', title)
    const confirm = dialogButton(label, 'primary', 'submit')
    const footer = node('footer', '')
    const cancel = dialogButton('Болих', 'outline')
    cancel.onclick = close
    footer.append(cancel, confirm)
    form.replaceChildren(node('p', description), footer)
    form.onsubmit = async (event) => {
      event.preventDefault()
      if (confirm.disabled || !dialog.open) return
      confirm.disabled = true
      const active = controller
      const owner = root.state.user.get()?.id
      try {
        await submit()
        accountCache.invalidate(owner, ['/api/v1/chats/leases', '/api/v1/chats/blocks', '/api/v1/chats/escrows'])
        if (active !== controller || active.signal.aborted) return
        close()
        reload()
      } catch (error) {
        if (active !== controller || active.signal.aborted) return
        confirm.disabled = false
        form.querySelector('p').textContent = error.message
      }
    }
    if (!dialog.open) dialog.showModal()
    cancel.focus()
  }
  function blocks(list, items) {
    if (!items.length) list.append(node('p', 'Блоклосон хэрэглэгч алга.'))
    for (const item of items) {
      const row = node('div', '', 'manage-row')
      const name = node('div', item.name)
      name.append(node('small', item.title))
      if (item.created_at) name.append(node('small', new Date(item.created_at).toLocaleDateString('mn-MN')))
      row.append(
        name,
        button('Блок тайлах', () =>
          ask(
            'Блок тайлах уу?',
            item.name + ' · ' + item.title + ' — Таны тавьсан блок бүх зарын чатад тайлагдана.',
            'Блок тайлах',
            async () => {
              await request('/api/v1/chats/' + encodeURIComponent(item.id) + '/block', { method: 'DELETE' })
              root.dispatchEvent(new Event('hamtry-unblocked'))
            },
          ),
        ),
      )
      list.append(row)
    }
  }
  function leases(list, { items, today }, requestId) {
    const headings = ['Хүчинтэй', 'Хүлээгдэж буй', 'Дууссан']
    const groups = headings.map(() => node('section', ''))
    const tabs = node('div', '', 'lease-status-tabs')
    tabs.setAttribute('role', 'group')
    tabs.setAttribute('aria-label', 'Гэрээний төлөв')
    const select = (index) =>
      groups.forEach((group, i) => {
        group.hidden = i !== index
        tabs.children[i].setAttribute('aria-pressed', String(i === index))
      })
    let selected = 0
    list.append(tabs, ...groups)
    for (const item of items) {
      const pending = item.state === 'pending',
        accepted = item.state === 'accepted'
      const end = accepted ? item.end_date : item.expires
      const done = end <= today
      const index = done ? 2 : pending || !item.signed ? 1 : 0
      const card = node('details', '', 'manage-card')
      const summary = node('summary', item.listing_title)
      const state = done
        ? 'Дууссан'
        : pending
          ? 'Дуусгах хүсэлттэй'
          : accepted
            ? 'Дуусахаар тохирсон'
            : !item.signed
              ? 'Гарын үсэг хүлээж байна'
              : 'Хүчинтэй'
      summary.append(node('small', state + ' · ' + item.start_date + ' — ' + end))
      const matched = requestId && item.requestId === requestId
      if (matched) {
        selected = index
        card.open = true
      }
      const facts = node('div', '', 'lease-facts')
      for (const [label, value] of [
        ['Сарын түрээс', money(item.rent)],
        ['Барьцаа', money(item.deposit)],
        ['Эзэмшигч', item.owner_name],
        ['Түрээслэгч', item.seeker_name],
        ['Анхны хугацаа', item.start_date + ' — ' + item.expires],
        ['Нэмэлт нөхцөл', item.terms],
      ]) {
        if (value) facts.append(node('span', label), node('strong', value))
      }
      card.append(summary, facts)
      const send = async (body) => {
        const active = controller
        const { data } = await request('/api/v1/chats/' + item.chat_id + '/leases/' + item.id + '/ending', {
          method: 'POST',
          body,
        })
        if (active !== controller || active.signal.aborted || screen.hidden) return
        const target = body.action === 'request' || body.action === 'accept' ? '/' + data.id : ''
        location.hash = 'dashboard/leases' + target
      }
      const details = (date, refund, reason) =>
        'Дуусгах өдөр · ' + date + '\nБуцаах барьцаа · ' + money(refund) + '\nШалтгаан · ' + reason
      const actions = node('div', '', 'manage-tabs')
      if (item.state) {
        const info = details(item.end_date, item.refund, item.reason)
        card.append(node('p', info, 'ending-info'))
        if (pending && !done) {
          const decide = (action, label) =>
            button(label, () =>
              ask(label + ' уу?', info, label, () => send({ action, requestId: item.requestId })),
            )
          if (item.mine) actions.append(decide('cancel', 'Хүсэлтийг цуцлах'))
          else {
            actions.append(decide('decline', 'Татгалзах'))
            if (item.end_date >= today) actions.append(decide('accept', 'Зөвшөөрөх'))
            else card.append(node('p', 'Хүсэлтийн огноо өнгөрсөн байна.'))
          }
        }
      } else if (item.signed && !done) {
        actions.append(
          button(
            'Гэрээг хугацаанаас өмнө дуусгах',
            () => {
              dialog.setAttribute('heading', 'Дуусгах хүсэлт')
              form.innerHTML = `<label>Дуусгах өдөр<input type="date" name="date" required></label>
          <label>Шалтгаан<textarea name="reason" required maxlength="500"></textarea></label>
          <label>Буцаах барьцаа (₮)<input type="number" name="refund" min="0" required></label>
          <small>Бүтнээр, хэсэгчлэн эсвэл буцаахгүй бол 0 гэж оруулна уу.</small>
          <footer><hamtry-button type="button" size="sm" variant="outline">Болих</hamtry-button><hamtry-button type="submit" size="sm">Хянах</hamtry-button></footer>`
              const fields = form.elements
              fields.date.min = today > item.start_date ? today : item.start_date
              fields.date.max = new Date(Date.parse(item.expires) - 86400000).toISOString().slice(0, 10)
              fields.refund.max = fields.refund.value = item.deposit
              form.querySelector('footer hamtry-button').onclick = close
              form.onsubmit = (event) => {
                event.preventDefault()
                const date = fields.date.value,
                  refund = fields.refund.valueAsNumber,
                  reason = fields.reason.value.trim()
                if (!reason) {
                  fields.reason.value = ''
                  form.reportValidity()
                  return
                }
                ask(
                  'Хүсэлт илгээх үү?',
                  details(date, refund, reason) + '\nНөгөө тал зөвшөөртөл гэрээ хүчинтэй байна.',
                  'Хүсэлт илгээх',
                  () => send({ action: 'request', date, reason, refund }),
                )
              }
              dialog.showModal()
            },
            'chat-secondary end-lease',
          ),
        )
      }
      if (item.signed)
        actions.prepend(
          button('Гэрээ харах · PDF', async () => {
            try {
              await openLease(item)
            } catch (error) {
              status.textContent = error.message
            }
          }),
        )
      else if (!done) {
        actions.prepend(
          button('Чат руу орж үргэлжлүүлэх', () =>
            root.dispatchEvent(new CustomEvent('hamtry-open-calendar-chat', { detail: item.chat_id })),
          ),
        )
      }
      if (item.deposit && item.signed) {
        const link = node('a', 'Эскроу', 'chat-secondary')
        link.href = '#escrow'
        actions.append(link)
      }
      card.append(actions)
      groups[index].append(card)
    }
    groups.forEach((group, i) => {
      tabs.append(button(headings[i], () => select(i), 'lease-status-tab'))
      if (!group.childElementCount && items.length) group.append(node('p', 'Энэ хэсэгт гэрээ алга.'))
    })
    if (!items.length) list.append(emptyGuide('leases'))
    const firstGroup = groups.findIndex((group) => group.querySelector('details'))
    select(requestId ? selected : Math.max(0, firstGroup))
    if (requestId && !items.some((item) => item.requestId === requestId))
      status.textContent = 'Энэ хүсэлт хаагдсан байна.'
  }
  useEffect(() => {
    const route = root.state.route.get(),
      user = root.state.user.get()
    const blocked = route.page === 'blocked',
      contracts = route.page === 'dashboard' && route.section === 'leases'
    screen.hidden = !blocked && !contracts
    find('[data-block-screen]').hidden = !blocked
    find('[data-lease-screen]').hidden = !contracts
    login.hidden = Boolean(user)
    const list = find(blocked ? '[data-block-list]' : '[data-lease-list]')
    reload = async () => {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      status.textContent = ''
      if (screen.hidden) return
      if (user === undefined) { list.replaceChildren(loadingSkeleton(blocked ? "blocks" : "leases")); return }
      if (!user) {
        list.replaceChildren()
        status.textContent = blocked ? 'Блоклосон хэрэглэгчдээ харахын тулд нэвтэрнэ үү.' : 'Гэрээнүүдээ харахын тулд нэвтэрнэ үү.'
        return
      }
      const path = '/api/v1/chats/' + (blocked ? 'blocks' : 'leases')
      const cached = accountCache.peek(user.id, path)
      if (!cached && !list.children.length) list.replaceChildren(loadingSkeleton(blocked ? 'blocks' : 'leases'))
      try {
        const { data } = cached || await accountCache.read(user.id, path, { signal })
        if (signal.aborted) return
        status.textContent = ''
        list.replaceChildren()
        if (blocked) blocks(list, data)
        else leases(list, data, route.requestId)
      } catch (error) {
        if (!signal.aborted) { list.replaceChildren(); status.textContent = error.message }
      }
    }
    void reload()
    return () => {
      controller?.abort()
      close()
      form.replaceChildren()
      list.replaceChildren()
    }
  })
  listen(root, 'hamtry-notifications-changed', () => {
    if (!find('[data-lease-screen]').hidden && !dialog.open) void reload()
  })
}
