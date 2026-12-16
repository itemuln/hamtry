import { onCleanup } from '@hamtry/library'
import './contextual-help.css'

const topics = [
  ['Гэрээ, баримт бичиг', [
    ['Гэрээ бэлтгэх', '#dashboard/documents', [
      ['[data-contract-upload]', 'DOCX загвараа байршуулна уу.'],
      ['.contract-key-list button', 'Баримт дотор курсороо тавиад оруулах түлхүүрээ сонгоно уу.'],
      ['.contract-actions-menu summary', 'Үйлдлүүд цэсийг нээгээд Хадгалах товчийг дарна уу.'],
    ]],
    ['Чатаас гэрээ нээх, гарын үсэг зурах', '#chat', [
      ['.chat-conversation', 'Гэрээ бэлтгэх харилцан яриагаа сонгоно уу.'],
      ['.chat-more', 'Нэмэлт үйлдлүүдийг нээгээд Гэрээ харах дээр дарна уу.'],
      ['.chat-contract-files hamtry-button', 'Урьдчилан харах гэрээгээ сонгоно уу.'],
      ['[data-contract-sign]', 'Гарын үсэг зурах дээр дараад гарын үсгээ оруулна уу.'],
      ['[data-contract-print]', 'PDF хадгалах дээр дарна уу.'],
    ]],
  ]],
  ['Чат, уулзалт', [
    ['Мессеж бичих', '#chat', [
      ['.chat-conversation', 'Харилцах хүнээ сонгоно уу.'],
      ['#chat-message-input', 'Мессежээ бичээд Илгээх товчийг дарна уу.'],
    ]],
    ['Хүсэлтүүд харах', '#chat', [
      ['.chat-requests-toggle', 'Хүсэлтүүд дээр дараад харилцан яриагаа сонгоно уу.'],
      ['.chat-messages-toggle', 'Мессежүүд дээр дараад үндсэн жагсаалт руу буцна уу.'],
    ]],
    ['Уулзалт товлох', '#chat', [
      ['.chat-conversation', 'Уулзах хүнтэйгээ чатаа нээнэ үү.'],
      ['.chat-meeting', 'Уулзалт товлох товчийг дарна уу.'],
      ['.chat-meeting-form', 'Өдөр, цагаа сонгоод саналаа илгээнэ үү.'],
    ]],
  ]],
  ['Бүртгэл, аюулгүй байдал', [
    ['Нүүрний баталгаажуулалт', '#security', [
      ['.verification-stage button', 'Аюулгүй байдлын хэсэгт и-мэйлийн алхмыг дуусгаад камерын шалгалтыг эхлүүлнэ үү.'],
      ['[data-selfie-next]', 'Камер ашиглах зөвшөөрөл өгөөд дэлгэцийн зааврыг дагана уу.'],
    ]],
    ['Хувийн мэдээлэл засах', '#profile', [
      ['.profile-information', 'Засах талбараа сонгоод мэдээллээ шинэчилж хадгална уу.'],
    ]],
    ['Мэдэгдэл харах', '#notifications', [
      ['.notification-screen', 'Мэдэгдлийн жагсаалтаас харах зүйлээ сонгоно уу.'],
    ]],
  ]],
  ['Зар хайх, нийтлэх', [
    ['Өрөө хайх', '#rooms', [
      ['.header-search .search-segment, .mobile-search-open', 'Хайлтаа нээгээд дүүрэг, төсөв, нөхцөлөө сонгоно уу.'],
      ['#results', 'Илэрцээс сонирхсон зараа нээнэ үү.'],
    ]],
    ['Газрын зураг ашиглах', '#map', [
      ['.browse-map', 'Газрын зураг дээрх тэмдэг дээр дараад зарыг харна уу.'],
    ]],
    ['Зар бэлтгэх', '#dashboard', [
      ['.dashboard-add', 'Шинэ зар нэмэх дээр дарна уу.'],
      ['.publish-form', 'Өрөөний мэдээлэл, зураг, байршлаа оруулаад нооргоо хадгална уу.'],
    ]],
  ]],
]

export function helpMenuMarkup(icon) {
  return `<details class="context-help-menu"><summary>${icon}<span>Тусламж</span></summary>
    <div class="context-help-flyout">
      ${topics.map(([category, guides], group) => `<details class="context-help-category" name="context-help-category">
        <summary>${category}</summary>
        <div class="context-help-flyout">${guides.map(([title], guide) => `<button type="button" data-help-guide="${group} ${guide}">${title}</button>`).join('')}</div>
      </details>`).join('')}
    </div>
  </details>`
}

export function setupContextualHelp(root, menu, listen) {
  const helpMenu = menu.querySelector('.context-help-menu')
  const positionFlyouts = () => {
    const bounds = menu.getBoundingClientRect()
    helpMenu.toggleAttribute('data-flyout-right', innerWidth - bounds.right >= 450)
    if (!helpMenu.open) return
    for (const item of [helpMenu, ...helpMenu.querySelectorAll('details[open]')]) {
      const flyout = item.querySelector(':scope > .context-help-flyout')
      flyout?.style.removeProperty('--help-offset')
      if (!flyout || getComputedStyle(flyout).position !== 'absolute') continue
      const rect = flyout.getBoundingClientRect()
      flyout.style.setProperty('--help-offset', `${Math.min(0, innerHeight - rect.bottom - 8)}px`)
    }
  }
  listen(helpMenu, 'toggle', positionFlyouts, { capture: true })
  listen(window, 'resize', positionFlyouts)
  const panel = document.createElement('aside')
  panel.className = 'context-help-guide'
  panel.popover = 'manual'
  panel.setAttribute('aria-label', 'Алхамчилсан тусламж')
  panel.innerHTML = `<p class="context-help-instruction" role="status"></p>
    <div><button type="button" data-help-close>Хаах</button><button type="button" data-help-next>Дараах</button></div>`
  root.append(panel)
  const message = panel.querySelector('p'), next = panel.querySelector('[data-help-next]')
  let guide, step = 0, target, timer
  const stop = () => {
    clearInterval(timer)
    guide = undefined
    target?.removeAttribute('data-help-target')
    target = undefined
    panel.hidePopover()
    root.append(panel)
  }
  const showTarget = () => {
    const selector = guide?.[2][step]?.[0]
    if (!selector) return
    const found = [...root.querySelectorAll(selector)].find(node => {
      const dialog = node.closest('hamtry-dialog, dialog')
      return node.getClientRects().length && !node.closest('[hidden]') && (!dialog || dialog.open)
    })
    const parent = found?.closest('hamtry-dialog, dialog') || root
    if (target !== found) {
      target?.removeAttribute('data-help-target')
      target = found
      target?.setAttribute('data-help-target', '')
      target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    if (panel.parentElement !== parent) {
      panel.hidePopover()
      parent.append(panel)
    }
    panel.toggleAttribute('data-help-top', Boolean(found && found.getBoundingClientRect().top > innerHeight / 2))
    if (!panel.matches(':popover-open')) panel.showPopover()
  }
  const showStep = () => {
    message.textContent = guide[2][step][1]
    next.textContent = step === guide[2].length - 1 ? 'Дуусгах' : 'Дараах'
    showTarget()
  }
  listen(menu, 'click', event => {
    const button = event.target.closest('[data-help-guide]')
    if (!button) return
    const [group, index] = button.dataset.helpGuide.split(' ').map(Number)
    stop()
    guide = topics[group][1][index]
    step = 0
    menu.hidePopover()
    if (location.hash !== guide[1]) location.hash = guide[1]
    showStep()
    timer = setInterval(showTarget, 150)
  })
  listen(panel.querySelector('[data-help-close]'), 'click', stop)
  listen(next, 'click', () => {
    if (!guide || ++step === guide[2].length) stop()
    else showStep()
  })
  onCleanup(() => { stop(); panel.remove() })
}
