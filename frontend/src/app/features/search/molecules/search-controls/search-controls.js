import { money } from '../../../../shared/format/money.js'
import { districtOptions } from '../../options.js'

const districtArt = {
  all: ['var(--surface-interactive)', '<path d="m5 14 14-5 13 5 11-5v26l-11 5-13-5-14 5z" fill="var(--surface-interactive)" stroke="var(--brand-primary)" stroke-width="2"/><path d="M19 9v26m13-21v26" stroke="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))" stroke-width="2"/><path d="M31 20c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0" fill="var(--brand-primary)"/><circle cx="24" cy="20" r="2.5" fill="var(--surface-base)"/>'],
  Сүхбаатар: ['var(--surface-interactive)', '<circle cx="37" cy="12" r="5" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M9 38h30v4H9z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M8 25h32v13H8z" fill="var(--surface-interactive)"/><path d="m5 25 19-12 19 12z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M14 28v9m7-9v9m6-9v9m7-9v9" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="3"/>'],
  'Хан-Уул': ['var(--surface-interactive)', '<circle cx="33" cy="13" r="6" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="m4 34 13-22 14 22z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="m17 12 6 10h-4l-2 4-2-4h-4z" fill="var(--surface-interactive)"/><path d="m19 34 11-16 14 16z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M5 38c10-8 20-4 32 0" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))" stroke-width="4" stroke-linecap="round"/>'],
  Баянзүрх: ['var(--surface-interactive)', '<circle cx="35" cy="13" r="5" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M4 34c6-2 9-11 16-11s12 10 24 11v4H4z" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M5 40c7-6 11-9 19-9s13 4 19 9" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="3"/><path d="m12 29 6-15 6 15z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M18 29v5" stroke="var(--brand-primary)" stroke-width="2"/>'],
  Баянгол: ['var(--surface-interactive)', '<path d="M8 22h12v16H8z" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M20 10h13v28H20z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M33 25h8v13h-8z" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M7 39h35" stroke="var(--brand-primary)" stroke-width="2.5"/><path d="M24 16h5m-5 6h5m-5 6h5M12 27h4m-4 5h4" stroke="var(--surface-interactive)" stroke-width="2"/>'],
  Чингэлтэй: ['var(--surface-interactive)', '<path d="M8 23 24 11l16 12v15H8z" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="m5 24 19-15 19 15" fill="none" stroke="var(--brand-primary)" stroke-width="4"/><path d="M19 26h10v12H19z" fill="var(--brand-primary)"/><path d="M6 39h36" stroke="var(--brand-primary)" stroke-width="3"/>'],
  Сонгинохайрхан: ['var(--surface-interactive)', '<path d="m4 36 12-18 12 18M17 36l13-23 14 23" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="M5 39c10-5 25-8 38-1" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="3"/><circle cx="14" cy="11" r="4" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/>'],
  Налайх: ['var(--surface-interactive)', '<path d="M6 30 20 15l11 11 5-7 8 11" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="3"/><path d="M5 36c9-6 12 5 21 0s12-5 17 0M11 42c5-3 11 1 16-1" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="2.5" stroke-linecap="round"/>'],
  Багануур: ['var(--surface-interactive)', '<circle cx="35" cy="13" r="6" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M8 31h32l-4 7H12z" fill="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))"/><path d="m13 30 7-9 7 3 7-7 6 13" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><circle cx="17" cy="40" r="3" fill="var(--brand-primary)"/><circle cx="31" cy="40" r="3" fill="var(--brand-primary)"/>'],
  Багахангай: ['var(--surface-interactive)', '<path d="M4 36q12-16 24 0 7-8 16 0" fill="color-mix(in srgb,var(--brand-primary) 30%,var(--surface-base))"/><path d="M24 35V15m0 6c-7 0-10-4-10-9 6 0 9 3 10 9m0 7c7 0 10-4 10-9-6 0-9 3-10 9" fill="none" stroke="color-mix(in srgb,var(--brand-primary) 65%,var(--surface-base))" stroke-width="3" stroke-linecap="round"/>'],
}

export function districtIllustration(value) {
  const [background, art] = districtArt[value] ?? districtArt.all
  return `<span class="district-illustration" style="background:${background}"><svg aria-hidden="true" viewBox="0 0 48 48">${art}</svg></span>`
}

export function districtChoices() {
  return districtOptions.map(([value, label]) => `<label><input type="radio" name="district" value="${value}" ${value === 'all' ? 'checked' : ''}>${districtIllustration(value)}<span>${label}</span></label>`).join('')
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
