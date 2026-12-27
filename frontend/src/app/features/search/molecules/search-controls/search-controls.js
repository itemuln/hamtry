import { money } from '../../../../shared/format/money.js'
import './search-controls.css'

const districtArt = {
  all: ['#eee7ff', '<path d="m5 14 14-5 13 5 11-5v26l-11 5-13-5-14 5z" fill="#f6f2ff" stroke="#7455b5" stroke-width="2"/><path d="M19 9v26m13-21v26" stroke="#b7a6e8" stroke-width="2"/><path d="M31 20c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0" fill="#7455b5"/><circle cx="24" cy="20" r="2.5" fill="white"/>'],
  Сүхбаатар: ['#fff0dd', '<circle cx="37" cy="12" r="5" fill="#f4b566"/><path d="M9 38h30v4H9z" fill="#cf7a4d"/><path d="M8 25h32v13H8z" fill="#ffe0b8"/><path d="m5 25 19-12 19 12z" fill="#d77850"/><path d="M14 28v9m7-9v9m6-9v9m7-9v9" stroke="#b85b3c" stroke-width="3"/>'],
  'Хан-Уул': ['#eaf3e5', '<circle cx="33" cy="13" r="6" fill="#f0bc67"/><path d="m4 34 13-22 14 22z" fill="#7aa68e"/><path d="m17 12 6 10h-4l-2 4-2-4h-4z" fill="#f4faf1"/><path d="m19 34 11-16 14 16z" fill="#4c816e"/><path d="M5 38c10-8 20-4 32 0" fill="none" stroke="#a0be82" stroke-width="4" stroke-linecap="round"/>'],
  Баянзүрх: ['#e2f5ef', '<circle cx="35" cy="13" r="5" fill="#f9bd64"/><path d="M4 34c6-2 9-11 16-11s12 10 24 11v4H4z" fill="#aad6bf"/><path d="M5 40c7-6 11-9 19-9s13 4 19 9" fill="none" stroke="#5ea68e" stroke-width="3"/><path d="m12 29 6-15 6 15z" fill="#468778"/><path d="M18 29v5" stroke="#426c62" stroke-width="2"/>'],
  Баянгол: ['#faeaf2', '<path d="M8 22h12v16H8z" fill="#eb997d"/><path d="M20 10h13v28H20z" fill="#a7669b"/><path d="M33 25h8v13h-8z" fill="#e8ae9b"/><path d="M7 39h35" stroke="#855073" stroke-width="2.5"/><path d="M24 16h5m-5 6h5m-5 6h5M12 27h4m-4 5h4" stroke="#ffedf4" stroke-width="2"/>'],
  Чингэлтэй: ['#e8edff', '<path d="M8 23 24 11l16 12v15H8z" fill="#a9a6db"/><path d="m5 24 19-15 19 15" fill="none" stroke="#6557a6" stroke-width="4"/><path d="M19 26h10v12H19z" fill="#6557a6"/><path d="M6 39h36" stroke="#6557a6" stroke-width="3"/>'],
  Сонгинохайрхан: ['#eef3da', '<path d="m4 36 12-18 12 18M17 36l13-23 14 23" fill="#86a569"/><path d="M5 39c10-5 25-8 38-1" fill="none" stroke="#567b57" stroke-width="3"/><circle cx="14" cy="11" r="4" fill="#eab35d"/>'],
  Налайх: ['#e2f4ff', '<path d="M6 30 20 15l11 11 5-7 8 11" fill="none" stroke="#6895bf" stroke-width="3"/><path d="M5 36c9-6 12 5 21 0s12-5 17 0M11 42c5-3 11 1 16-1" fill="none" stroke="#4387b3" stroke-width="2.5" stroke-linecap="round"/>'],
  Багануур: ['#ffeade', '<circle cx="35" cy="13" r="6" fill="#efac64"/><path d="M8 31h32l-4 7H12z" fill="#aa7462"/><path d="m13 30 7-9 7 3 7-7 6 13" fill="#d6946c"/><circle cx="17" cy="40" r="3" fill="#794f4a"/><circle cx="31" cy="40" r="3" fill="#794f4a"/>'],
  Багахангай: ['#e6f3e5', '<path d="M4 36q12-16 24 0 7-8 16 0" fill="#a2b780"/><path d="M24 35V15m0 6c-7 0-10-4-10-9 6 0 9 3 10 9m0 7c7 0 10-4 10-9-6 0-9 3-10 9" fill="none" stroke="#56845e" stroke-width="3" stroke-linecap="round"/>'],
}

export function districtIllustration(value) {
  const [background, art] = districtArt[value] ?? districtArt.all
  return `<span class="district-illustration" style="background:${background}"><svg aria-hidden="true" viewBox="0 0 48 48">${art}</svg></span>`
}

const budgetMin = 50_000
const budgetMax = 5_000_000
const budgetStep = 50_000
const unlimitedStop = budgetMax + budgetStep
export const budgetFromSlider = value => Number(value) === unlimitedStop ? 0 : Number(value)
export const budgetToSlider = price => price || unlimitedStop

export function syncBudgetSlider(input) {
  const amount = budgetFromSlider(input.value)
  const label = amount ? money(amount) : 'Хязгааргүй'
  input.setAttribute('aria-valuetext', label)
  input.labels[0].querySelector('output').textContent = label
}

export function budgetSlider(id) {
  return `<label class="budget-slider" for="${id}">
    <span class="budget-slider-heading"><span>Сарын дээд төсөв</span><output for="${id}">Хязгааргүй</output></span>
    <input id="${id}" type="range" name="maxPrice" aria-label="Сарын дээд төсөв" min="${budgetMin}" max="${unlimitedStop}" step="${budgetStep}" value="${unlimitedStop}" aria-valuetext="Хязгааргүй">
    <span class="budget-slider-scale" aria-hidden="true"><span>${money(budgetMin)}</span><span>Хязгааргүй</span></span>
  </label>`
}
