import { $, listen, onCleanup, required } from '@hamtry/library'
import { conditionOptions, districtOptions, syncConditions } from '../../options.js'
import { initialFilters } from '../../model.js'
import { money } from '../../../../shared/format/money.js'
import { budgetFromSlider, budgetSlider, budgetToSlider, districtIllustration, syncBudgetSlider } from '../../molecules/search-controls/search-controls.js'
import './mobile-search.css'

const categories = [['rooms', 'Өрөө'], ['roommates', 'Өрөөний хамтрагч']]

const categoryArt = {
  rooms: `<path d="M8 23 24 10l16 13v16H8z" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/>
        <path d="M4 24 24 7l20 17" fill="none" stroke="var(--brand-primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M21 39V26h9v13" fill="var(--brand-primary)"/>
        <path d="M12 26h6v6h-6z" fill="var(--surface-interactive)"/>`,
  roommates: `<circle cx="17" cy="17" r="6" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><circle cx="32" cy="14" r="6" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/>
        <path d="M23 37v-6a9 9 0 0 1 18 0v6z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/>
        <path d="M6 39v-6a11 11 0 0 1 22 0v6z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/>
        <path d="M17 14h-5m20-3h-4" stroke="var(--brand-primary)" stroke-width="2" stroke-linecap="round"/>`,
}

const illustration = (art, className) => `<span class="${className}"><svg aria-hidden="true" viewBox="0 0 48 48">${art}</svg></span>`

const categoryLabel = (kind, label) => `${illustration(categoryArt[kind], 'mobile-category-art')}<span>${label}</span>`

const districtTileMarkup = () => districtOptions.map(([value, label]) => `
  <label class="mobile-district-tile${value === 'all' ? ' mobile-district-all' : ''}" data-district-tile="${value}">
    <input type="radio" name="district" value="${value}">
    ${districtIllustration(value)}
    <span>${label}</span>
  </label>`).join('')


export function mobileSearchBar(icon) {
  return `
    <div class="mobile-browse">
      <div class="mobile-search-row"><button class="mobile-search-open" type="button" aria-haspopup="dialog" aria-controls="mobile-search">
        ${icon('search')}<span class="mobile-search-copy"><strong>Хайлт эхлүүлэх</strong><small hidden></small></span>
      </button><a class="search-discover" href="#discover" aria-label="Сонголт">${icon("discover")}<span>Сонголт</span></a></div>
      <nav class="mobile-categories" aria-label="Хайх төрөл">
        ${categories.map(([kind, label]) => `<a href="#${kind}" data-mobile-category="${kind}">${categoryLabel(kind, label)}</a>`).join('')}
      </nav>
    </div>`
}

export function mobileSearchDialog(icon) {
  const options = (items, name, type) => items.map(([value, label, symbol]) => `
    <label class="mobile-search-option">
      <input type="${type}" name="${name}" value="${value}">
      ${symbol ? `<span class="mobile-option-art" data-option-art="${symbol}">${icon(symbol)}</span>` : ''}
      <span>${label}</span>
    </label>`).join('')
  return `
    <dialog id="mobile-search" aria-label="Өрөө эсвэл хамтрагч хайх">
      <form class="mobile-search-form">
        <header class="mobile-search-header">
          <div class="mobile-categories" role="group" aria-label="Хайх төрөл">
            ${categories.map(([kind, label]) => `<button type="button" data-mobile-kind="${kind}" aria-pressed="false">${categoryLabel(kind, label)}</button>`).join('')}
          </div>
          <button type="button" class="mobile-search-close" aria-label="Хайлтыг хаах">${icon('close')}</button>
        </header>
        <div class="mobile-search-steps">
          <details name="mobile-search-step" data-mobile-step="district">
            <summary><span class="mobile-step-title">${icon('location')}Аль дүүрэгт?</span><small data-mobile-summary="district"></small></summary>
            <div class="mobile-search-body">
              <label class="mobile-district-input">${icon('search')}<input type="search" placeholder="Дүүрэг хайх" aria-label="Дүүрэг хайх"></label>
              <fieldset class="mobile-district-options" aria-label="Дүүрэг сонгох">${districtTileMarkup()}</fieldset>
              <p class="mobile-district-empty" role="status" hidden>Тохирох дүүрэг олдсонгүй.</p>
            </div>
          </details>
          <details name="mobile-search-step" data-mobile-step="maxPrice">
            <summary><span class="mobile-step-title">${icon('budget')}Сарын төсөв</span><small data-mobile-summary="maxPrice"></small></summary>
            <div class="mobile-search-body">
              ${budgetSlider('mobile-budget-range')}
            </div>
          </details>
          <details name="mobile-search-step" data-mobile-step="conditions">
            <summary><span class="mobile-step-title">${icon('conditions')}Нөхцөл</span><small data-mobile-summary="conditions"></small></summary>
            <div class="mobile-search-body">
              <fieldset class="mobile-search-options" aria-label="Хүссэн нөхцөлүүд">${options(conditionOptions.map(([label, symbol]) => [label, label, symbol]), 'conditions', 'checkbox')}</fieldset>
            </div>
          </details>
        </div>
        <div class="mobile-search-actions">
          <button type="button" class="mobile-search-clear">Цэвэрлэх</button>
          <button type="submit">${icon('search')}Хайх</button>
        </div>
      </form>
    </dialog>`
}

export function setupMobileSearch(root, { state, closeSearchPanels, onSearch }) {
  const dialog = required('#mobile-search', root)
  const trigger = required('.mobile-search-open', root)
  const form = required('.mobile-search-form', dialog)
  const heading = required('.mobile-search-copy strong', trigger)
  const hint = required('.mobile-search-copy small', trigger)
  const steps = $('[data-mobile-step]', dialog)
  const categories = $('[data-mobile-category]', root)
  const kindButtons = $('[data-mobile-kind]', dialog)
  const fields = $('[name]', form).filter(field => field.matches('input'))
  const budgetRange = required('#mobile-budget-range', dialog)
  const districtInput = required('.mobile-district-input input', dialog)
  const districtTiles = $('.mobile-district-tile', dialog)
  let kind = 'rooms'

  const readFields = () => {
    const data = new FormData(form)
    return {
      district: String(data.get('district') || 'all'),
      maxPrice: budgetFromSlider(data.get('maxPrice')),
      conditions: data.getAll('conditions'),
    }
  }

  const updateSummaries = () => {
    syncBudgetSlider(budgetRange)
    const { district, maxPrice, conditions } = readFields()
    required('[data-mobile-summary="district"]', dialog).textContent = district === 'all' ? 'Бүх дүүрэг' : district
    required('[data-mobile-summary="maxPrice"]', dialog).textContent = maxPrice ? money(maxPrice) : 'Хязгааргүй'
    required('[data-mobile-summary="conditions"]', dialog).textContent = conditions.length ? `${conditions.length} сонгосон` : 'Сонгох'
  }

  const filterDistricts = () => {
    const query = districtInput.value.trim().toLocaleLowerCase('mn')
    for (const tile of districtTiles) tile.hidden = !tile.textContent.toLocaleLowerCase('mn').includes(query)
    required('.mobile-district-empty', dialog).hidden = districtTiles.some(tile => !tile.hidden)
  }

  const startSteps = () => {
    syncConditions(form, kind)
    updateSummaries()
    const roommates = kind === 'roommates'
    for (const button of kindButtons) button.setAttribute('aria-pressed', String(button.dataset.mobileKind === kind))
    for (const step of steps) {
      step.hidden = roommates && step.dataset.mobileStep === 'district'
      step.open = step.dataset.mobileStep === (roommates ? 'maxPrice' : 'district')
    }
    required('.mobile-search-steps', dialog).scrollTop = 0
  }

  const loadFields = filters => {
    for (const field of fields) {
      if (field === budgetRange) field.value = budgetToSlider(filters.maxPrice)
      else field.checked = field.type === 'checkbox'
        ? filters.conditions.includes(field.value)
        : String(filters[field.name]) === field.value
    }
    districtInput.value = ''
    filterDistricts()
    updateSummaries()
  }

  listen(trigger, 'click', () => {
    closeSearchPanels()
    kind = root.dataset.searchKind
    loadFields(state.filters.get())
    startSteps()
    dialog.showModal()
    required('details[open] summary', dialog).focus()
  })
  for (const button of kindButtons) listen(button, 'click', () => {
    kind = button.dataset.mobileKind
    startSteps()
  })
  listen(districtInput, 'input', filterDistricts)
  listen(districtInput, 'keydown', event => {
    if (event.key === 'Enter') event.preventDefault()
  })
  listen(form, 'change', updateSummaries)
  listen(budgetRange, 'input', updateSummaries)
  for (const radio of $('[name="district"]', form)) listen(radio, 'click', () => {
    const budget = required('[data-mobile-step="maxPrice"]', dialog)
    budget.open = true
    required('summary', budget).focus()
  })
  listen(required('.mobile-search-clear', dialog), 'click', () => {
    state.showSearchMap.set(false)
    state.filters.set({ ...initialFilters })
    loadFields(initialFilters)
    startSteps()
    required('details[open] summary', dialog).focus()
  })
  listen(required('.mobile-search-close', dialog), 'click', () => dialog.close())
  const mobileWidth = matchMedia('(max-width: 40rem)')
  listen(mobileWidth, 'change', event => { if (!event.matches) dialog.close() })
  listen(window, 'hashchange', () => dialog.close())
  onCleanup(() => dialog.close())
  listen(form, 'submit', event => {
    event.preventDefault()
    const fields = readFields()
    const filter = state.filters.get()
    state.filters.set({
      ...filter,
      ...(kind === 'rooms' ? fields : { maxPrice: fields.maxPrice, conditions: fields.conditions }),
      query: '',
    })
    state.kind.set(kind)
    onSearch(kind)
    dialog.close()
    if (state.route.get().page !== kind) location.hash = kind
    required('#results', root).focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  })

  return (activeKind, filters) => {
    for (const link of categories) {
      if (link.dataset.mobileCategory === activeKind) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    const roommates = activeKind === 'roommates'
    const summary = [
      !roommates && filters.district !== 'all' && filters.district,
      filters.maxPrice > 0 && money(filters.maxPrice),
      filters.conditions.length > 0 && `${filters.conditions.length} нөхцөл`,
    ].filter(Boolean).join(' · ')
    heading.textContent = summary ? roommates ? 'Хамтрагч хайх' : 'Өрөө хайх' : 'Хайлт эхлүүлэх'
    hint.textContent = summary
    hint.hidden = !summary
  }
}
