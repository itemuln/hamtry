import { conditionsFor, conditionTitle, districtOptions } from '../../../search/options.js'
import { initialFilters } from '../../../search/model.js'
import { budgetSlider, budgetFromSlider, districtChoices, districtIllustration, syncBudgetSlider } from '../../../search/molecules/search-controls/search-controls.js'
import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'

export const roomFilters = `<details name="map-panels" class="map-menu room-filters">
  <summary aria-label="Өрөө шүүх">${searchIcon('conditions')}<span>Өрөө шүүх</span><b hidden></b></summary>
  <form class="map-panel">
    <div class="panel-heading"><strong>Өрөө шүүх</strong><button type="reset">Цэвэрлэх</button></div>
    <div class="map-district">
      <button type="button" aria-haspopup="dialog" aria-label="Дүүрэг сонгох" data-open="district">
        <span class="district-choice"></span>${searchIcon('next')}
      </button>
      <dialog data-panel="district" aria-labelledby="map-district-title">
        <div class="panel-heading"><strong id="map-district-title">Дүүргээ сонгох</strong>
          <button type="button" data-close aria-label="Хаах">${searchIcon('close')}</button></div>
        <div class="district-choices">${districtChoices()}</div>
      </dialog>
    </div>
    ${budgetSlider('map-budget-range')}
    <div class="panel-heading">
      <strong>Нөхцөлүүд</strong>
      <button class="add-condition" type="button" data-open="conditions" aria-haspopup="dialog" aria-label="Нөхцөл нэмэх">${searchIcon('plus')}</button>
    </div>
    <div class="chosen-conditions" hidden></div>
    <dialog data-panel="conditions" aria-labelledby="map-conditions-title">
      <div class="panel-heading"><strong id="map-conditions-title">Өрөөний нөхцөлүүд</strong>
        <button type="button" data-close aria-label="Хаах">${searchIcon('close')}</button></div>
      <div class="map-options">${conditionsFor('rooms').map(([label, icon]) =>
        `<label><input type="checkbox" name="condition" value="${label}">${searchIcon(icon)}${conditionTitle(label, 'rooms')}</label>`).join('')}</div>
      <button type="button" class="map-done" data-close>Болсон</button>
    </dialog>
  </form>
</details>`

export function readRoomFilters(form) {
  return { ...initialFilters, district: form.get('district') || 'all',
    maxPrice: budgetFromSlider(form.get('maxPrice')), conditions: form.getAll('condition') }
}

export function setupMapMenus(toolbar, onFilters, signal) {
  const menu = toolbar.querySelector('.room-filters')
  const form = menu.querySelector('form')
  const count = menu.querySelector('b')
  const slider = form.querySelector('[type=range]')
  const chips = form.querySelector('.chosen-conditions')
  const render = () => {
    const filters = readRoomFilters(new FormData(form))
    const total = Number(filters.district !== 'all') + Number(!!filters.maxPrice) + filters.conditions.length
    count.hidden = !total
    count.textContent = String(total)
    const [key, label] = districtOptions.find(([value]) => value === filters.district) ?? districtOptions[0]
    form.querySelector('.district-choice').innerHTML = districtIllustration(key) + label
    syncBudgetSlider(slider)
    chips.hidden = !filters.conditions.length
    chips.replaceChildren()
    for (const input of form.querySelectorAll('[name=condition]:checked')) {
      const chip = document.createElement('button')
      chip.type = 'button'
      const name = conditionTitle(input.value, 'rooms')
      chip.setAttribute('aria-label', name + ' хасах')
      chip.textContent = name + ' ×'
      chip.onclick = () => {
        input.checked = false
        onFilters(render())
        form.querySelector('[data-open=conditions]').focus()
      }
      chips.append(chip)
    }
    return filters
  }
  render()
  slider.addEventListener('input', () => syncBudgetSlider(slider), { signal })
  form.addEventListener('change', () => onFilters(render()), { signal })
  form.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (button?.dataset.open) form.querySelector('[data-panel=' + button.dataset.open + ']').showModal()
    if (button?.hasAttribute('data-close')) button.closest('dialog').close()
    if (event.target.matches('input[name=district]')) event.target.closest('dialog').close()
  }, { signal })
  form.addEventListener('reset', () => {
    setTimeout(() => { if (!signal.aborted) onFilters(render()) }, 0)
  }, { signal })
  const closeDialog = () => form.querySelector('dialog[open]')?.close()
  signal.addEventListener('abort', closeDialog, { once: true })
  window.addEventListener('hashchange', closeDialog, { signal })
  toolbar.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    if (event.target.closest('dialog')) return
    const panel = toolbar.querySelector('details[open]')
    if (panel) {
      event.preventDefault()
      panel.open = false
      panel.querySelector('summary').focus()
    }
  }, { signal })
}
