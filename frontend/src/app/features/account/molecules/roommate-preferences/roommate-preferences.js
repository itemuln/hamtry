import { profileInterests, profileIcon, profileIcons } from '../profile-details/profile-details.js'
import './roommate-preferences.css'

const bands = ['18–24', '25–29', '30–39', '40–49', '50+']
const choices = (name, items, radio = false) => items.map(([value, label, symbol]) =>
  `<label><input type="${radio ? 'radio' : 'checkbox'}" name="${name}" value="${value}">${symbol ? profileIcon(profileIcons[symbol]) : ''}<span>${label}</span></label>`
).join('')

export function roommateSteps() {
  const ages = bands.map(value => [value, value])
  return `<fieldset class="match-options" data-preference-step="selfAge" hidden>
    <legend>Өрөө санал болгогчтой хэр тохирохыг тооцоход ашиглана. Насны бүлгийг тань харуулахгүй.</legend>
    <div>${choices('ageBand', [...ages, ['', 'Хэлэхгүй']], true)}</div>
  </fieldset>
  <fieldset class="match-options" data-preference-step="preferredAge" hidden>
    <legend>Олон бүлэг сонгож болно. Хоосон үлдээвэл нас харгалзахгүй.</legend>
    <div>${choices('ageBands', ages)}</div>
  </fieldset>
  <fieldset class="match-options" data-preference-step="preferredInterests" hidden>
    <legend>5 хүртэл сонгоорой. Хоосон үлдээвэл сонирхол харгалзахгүй.</legend>
    <div>${choices('preferredInterest', profileInterests.map(([key, icon, label]) => [key, label, icon]))}</div>
  </fieldset>`
}

export function fillRoommate(form, saved = {}) {
  form.elements.ageBand.value = saved.ageBand || ''
  for (const input of form.elements.ageBands) input.checked = Boolean(saved.ageBands?.includes(input.value))
  for (const input of form.elements.preferredInterest) input.checked = Boolean(saved.interests?.includes(input.value))
}

export function limitInterests(form) {
  const options = [...form.elements.preferredInterest]
  const full = options.filter(input => input.checked).length >= 5
  for (const input of options) input.disabled = full && !input.checked
}

export function readRoommate(form, saved = {}) {
  const data = new FormData(form)
  return {
    ageBand: data.get('ageBand') || null,
    ageBands: data.getAll('ageBands'),
    interests: data.getAll('preferredInterest'),
    ...(data.get('lookingFor') === 'rooms' ? { ageBands: saved.ageBands || [], interests: saved.interests || [] } : {}),
  }
}

export function preferenceLabels(value) {
  if (!value) return []
  return [
    value.ageBands?.length && value.ageBands.join(', ') + ' нас',
    profileInterests.filter(([id]) => value.interests?.includes(id)).map(([, , label]) => label).join(', '),
  ].filter(Boolean)
}
