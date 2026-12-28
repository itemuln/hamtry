import { listen, onCleanup } from '@hamtry/library'
import { request, accountCache } from '../../../../shared/http/client.js'
import { money } from '../../../../shared/format/money.js'
import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'
import { decisionButton } from '../../atoms/decision-button/decision.js'
import { emptyGuide } from '../../../workspace/molecules/empty-guide/empty-guide.js'
import { loadingSkeleton } from '../../../../shared/molecules/loading-skeleton/loading-skeleton.js'
import './style.css'

const base = '/api/v1/chats'
const path = (id) => base + '/' + encodeURIComponent(id) + '/agreements'
const element = (tag, text, cls) => {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}
const action = (label, run) => {
  const button = element('button', label, 'deal-action')
  button.type = 'button'
  button.addEventListener('click', run)
  return button
}

export function setupAgreements(root, current, refresh, openContract) {
  const post = async (url, body) => {
    const owner = current().user
    const result = await request(url, { method: 'POST', body })
    accountCache.invalidate(owner, [base + '/leases', base + '/escrows'])
    return result
  }
  const modal = document.createElement('hamtry-dialog')
  modal.className = 'deal-dialog'
  const form = document.createElement('form')
  modal.append(form)
  root.append(modal)
  onCleanup(() => modal.remove())
  let save, context
  const present = (heading, fields, submit, handler) => {
    context = current()
    save = handler
    modal.setAttribute('heading', heading)
    form.innerHTML =
      fields +
      '<p role="alert"></p><footer><button type="button" data-close>Болих</button><button type="submit"></button></footer>'
    form.querySelector('[type=submit]').textContent = submit
    form.querySelector('[data-close]').onclick = () => modal.close()
    modal.showModal()
  }
  listen(form, 'submit', async (event) => {
    event.preventDefault()
    const button = form.querySelector('[type=submit]')
    if (button.disabled || context?.user !== current().user) return
    button.disabled = true
    try {
      const id = await save(Object.fromEntries(new FormData(form)), context)
      if (!button.isConnected || current().user !== context.user) return
      modal.close()
      await refresh(id)
    } catch (error) {
      if (button.isConnected) form.querySelector('[role=alert]').textContent = error.message
    } finally {
      button.disabled = false
    }
  })

  function propose(terms = false, rent = '') {
    const amount = '<input type="number" inputmode="numeric" required step="1" max="100000000"'
    present(
      terms ? 'Түрээсийн нөхцөл' : 'Таны үнийн санал',
      '<label>Сарын түрээс (₮)' +
        amount +
        ' min="1" name="rent" placeholder="Үнийн саналаа бичнэ үү"></label>' +
        (terms
          ? `<label>Барьцаа (₮)${amount} min="0" name="deposit" placeholder="Барьцаагүй бол 0"></label>
      <div><label>Нүүх өдөр<input required type="date" name="start"></label>
      <label>Хугацаа (сар)<input required type="number" name="months" min="1" max="120" value="12"></label></div>
      <label>Нэмэлт нөхцөл<textarea name="terms" maxlength="1200" placeholder="Хэрэглээний зардал, төлбөрийн өдөр, барьцаа буцаах нөхцөл…"></textarea></label>`
          : ''),
      'Санал илгээх',
      async (data, ctx) => {
        let id = ctx.id
        if (!id && ctx.listing) id = (await post(base, { listingId: ctx.listing })).data.id
        if (!id) throw Error('Чатаа дахин нээнэ үү.')
        const body = { rent: Number(data.rent) }
        if (terms)
          Object.assign(body, {
            deposit: Number(data.deposit),
            start: data.start,
            months: Number(data.months),
            terms: data.terms,
          })
        await post(path(id), body)
        return id
      },
    )
    if (!terms) form.querySelector('[data-close]').textContent = 'Шууд чатлах'
    form.elements.rent.value = rent
    form.elements.rent.focus()
  }

  async function documentView(id, m, filled, lease = null) {
    const owner = current().user
    const url = path(id) + '/' + m.deal_id
    const { data } = await request(url)
    if (current().user !== owner || (!lease && current().id !== id)) return
    // Гэрээг өмнөх шигээ DOCX загвараар бөглөж, гарын үсэг болон PDF-тэй харуулна.
    const end = new Date(data.start_date + 'T00:00:00Z')
    end.setUTCMonth(end.getUTCMonth() + Number(data.months))
    const terms = {
      rent: data.rent,
      deposit: data.deposit,
      owner: data.owner_name,
      tenant: data.seeker_name,
      'lease.start_date': data.start_date,
      'lease.end_date': Number.isNaN(end.getTime()) ? '' : end.toISOString().slice(0, 10),
      'lease.terms': data.terms || 'Байхгүй',
      // Хадгалсан гарын үсгийг харуулж, шинээр зурсныг энэ хаяг руу илгээнэ.
      sign: url,
      signatures: { owner: data.owner_signature, tenant: data.seeker_signature },
    }
    if (filled) return openContract(terms, lease)
    present(
      'Түрээсийн гэрээ',
      '<label>Таны бүтэн нэр<input required name="name" minlength="2" maxlength="100" autocomplete="name"></label><small>Бөглөсөн нэрийг нөгөө тал харна. Энэ нь цахим гарын үсэг биш.</small>',
      'Мэдээллээ батлах',
      async (values) => {
        await post(url, { action: 'fill', name: values.name })
        openContract(terms)
        return id
      },
    )
  }

  function card(el, m, thread) {
    const id = thread.id,
      price = m.deposit == null
    const filled = thread.owner_id === current().user ? m.owner_filled : m.seeker_filled
    const historical = m.deal_proposal && !m.latest_deal
    const state =
      historical && (m.deal_status === 'sent' || m.deal_status === 'completed')
        ? 'accepted'
        : m.deal_status
    el.classList.add('deal-card')
    const title = element(
      'strong',
      price
        ? 'Үнийн санал'
        : state === 'sent' || state === 'completed'
          ? 'Түрээсийн гэрээ'
          : 'Түрээсийн нөхцөл',
    )
    const visual = element('div', '', 'deal-visual')
    visual.setAttribute('aria-hidden', 'true')
    visual.innerHTML = searchIcon(price ? 'money' : 'shield')
    if (thread.photo_id) {
      const image = new Image()
      image.alt = ''
      image.onload = () => visual.replaceChildren(image)
      image.src = `/api/v1/media/public/${encodeURIComponent(thread.photo_id)}`
    }
    el.append(visual, title, element('b', money(m.rent) + ' / сар'))
    if (!price) {
      el.append(
        element('span', 'Барьцаа · ' + money(m.deposit)),
        element('span', m.start_date + ' · ' + m.months + ' сар'),
      )
      if (m.terms) el.append(element('p', m.terms))
    }
    const status = element(
      'small',
      {
        pending: 'Хариу хүлээж байна',
        accepted: price ? 'Зөвшөөрсөн' : 'Тохиролцсон',
        declined: 'Татгалзсан',
        sent: 'Бөглөсөн тал · ' + (m.owner_filled + m.seeker_filled) + '/2',
        completed: 'Хоёр тал бөглөсөн',
      }[state],
    )
    status.setAttribute('role', 'status')
    const controls = element('div', '', 'chat-request-actions')
    el.append(status, controls)
    const run = async (task) => {
      for (const button of controls.children) button.disabled = true
      try {
        await task()
      } catch (error) {
        status.textContent = error.message
      } finally {
        for (const button of controls.children) button.disabled = false
      }
    }
    const decide = (value) =>
      run(async () => {
        await post(path(id) + '/' + m.deal_id, { action: value })
        await refresh(id)
      })
    if ((state === 'pending' || historical) && m.author_id !== current().user) {
      controls.append(
        decisionButton(true, price ? 'Зөвшөөрөх' : 'Тохиролцох', () => decide('accept')),
        decisionButton(false, 'Татгалзах', () => decide('decline')),
      )
    }
    if (historical) {
      for (const button of controls.children) button.disabled = true
      return
    }
    if (state === 'accepted')
      controls.append(
        price
          ? action('Нөхцөл тохирох', () => propose(true, m.rent))
          : action('Гэрээ үүсгэж илгээх', () => decide('send')),
      )
    if (state === 'sent' || state === 'completed') {
      controls.append(
        action(filled ? 'Гэрээ харах' : 'Гэрээ бөглөх', () => run(() => documentView(id, m, filled))),
      )
      if (state === 'completed' && m.deposit > 0)
        controls.append(
          action('Эскроу', () => {
            location.hash = 'escrow'
          }),
        )
    }
  }
  return { propose, card, documentView, close: () => modal.close() }
}

const escrowViews = new WeakMap()
const escrowNumber = (item) => item.id.slice(0, 8).toUpperCase()
const escrowDate = (item) => new Date(item.created_at).toLocaleDateString('mn-MN')
const escrowGuide = `<section class="escrow-guide"><h3>Эскроу гэж юу вэ?</h3>
  <p>Барьцааг түрээслэгч, эзэмшигч хоёрын аль нь ч дангаараа захиран зарцуулахгүйгээр гуравдагч тал түр хадгалж, гэрээ дуусахад тохирсон дүнгээр буцаадаг зарчим.</p>
  <h3>Энд юу бүртгэгддэг вэ?</h3>
  <ol><li>Барьцаатай гэрээг хоёр тал бөглөхөд тохирсон дүн бүртгэгдэнэ.</li>
  <li>Гэрээг хугацаанаас нь өмнө дуусгах бол буцаах дүнгээ гэрээний хэсгээс санал болгоно.</li>
  <li>Нөгөө тал зөвшөөрвөл буцаахаар тохирсон дүн энд харагдана.</li></ol>
  <p class="escrow-notice" role="note"><b>Мөнгө байршаагүй.</b> hamtry одоогоор барьцааны мөнгийг хүлээн авдаггүй, хадгалдаггүй, шилжүүлдэггүй. Энэ нь зөвхөн тохиролцооны бүртгэл.</p></section>`

function openEscrow(dialog, item) {
  dialog.setAttribute('heading', item ? 'Барьцааны дэлгэрэнгүй' : 'Эскроуны тухай')
  dialog.innerHTML = escrowGuide
  if (item) {
    const facts = element('div', '', 'lease-facts')
    for (const [label, value] of [
      ['Зар', item.listing_title],
      ['Тохирсон барьцаа', money(item.deposit)],
      ['Төлөв', item.end_date ? 'Буцаах дүнгээ тохирсон' : 'Барьцаагаа тохирсон'],
      ['Бүртгэсэн өдөр', escrowDate(item)],
      ['Гэрээ дуусах өдөр', item.end_date],
      ['Буцаахаар тохирсон', item.end_date && money(item.refund)],
      ['Бүртгэлийн дугаар', escrowNumber(item)],
    ])
      if (value) facts.append(element('span', label), element('strong', value))
    const actions = element('div', '', 'escrow-actions')
    const lease = element('hamtry-button', 'Гэрээнүүд харах')
    lease.setAttribute('variant', 'outline')
    lease.onclick = () => {
      location.hash = 'dashboard/leases'
    }
    const chat = element('hamtry-button', 'Чат нээх')
    chat.onclick = () =>
      dialog.dispatchEvent(new CustomEvent('hamtry-open-calendar-chat', { detail: item.chat_id, bubbles: true }))
    for (const button of [lease, chat]) button.setAttribute('size', 'sm')
    actions.append(lease, chat)
    dialog.prepend(facts)
    dialog.append(actions)
  }
  dialog.showModal()
}

export async function renderEscrow(screen, user) {
  const previous = escrowViews.get(screen)
  const same = previous?.user === user && previous?.list.isConnected && screen.contains(previous.list)
  const list = same ? previous.list : element('div', '')
  const view = { user, list }
  escrowViews.set(screen, view)
  if (!same) {
    const dialog = element('hamtry-dialog', '', 'deal-dialog escrow-dialog')
    const about = action('Эскроу гэж юу вэ?', () => openEscrow(dialog))
    screen.replaceChildren(
      element('h1', 'Эскроу'),
      element('p', 'Тохирсон барьцааны бүртгэл. hamtry одоогоор мөнгө хүлээн авдаггүй, хадгалдаггүй.'),
      about,
      list,
      dialog,
    )
  }
  const cached = accountCache.peek(user, base + '/escrows')
  if (!cached && !list.children.length) list.replaceChildren(loadingSkeleton('escrow'))
  if (user === undefined) return
  if (!user) {
    list.textContent = 'Эскроу дансаа харахын тулд нэвтэрнэ үү.'
    return
  }
  try {
    const { data } = cached || await accountCache.read(user, base + '/escrows')
    if (escrowViews.get(screen) !== view || !screen.contains(list)) return
    list.textContent = ''
    if (!data.length) list.append(emptyGuide('escrow'))
    for (const item of data) {
      const row = element('article', '')
      row.append(
        element('small', '№ ' + escrowNumber(item)),
        element('h3', item.listing_title),
        element('strong', money(item.deposit)),
        element('span', 'Барьцаагаа тохирсон · ' + escrowDate(item)),
      )
      if (item.end_date) row.append(element('span', item.end_date + ' · Буцаахаар тохирсон дүн · ' + money(item.refund)))
      const details = action('Дэлгэрэнгүй', () => openEscrow(screen.querySelector('.escrow-dialog'), item))
      details.setAttribute('aria-label', item.listing_title + ' · Дэлгэрэнгүй')
      row.append(details)
      list.append(row)
    }
  } catch (error) {
    if (escrowViews.get(screen) === view && !same) list.textContent = error.message
  }
}
