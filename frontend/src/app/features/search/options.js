export const districts = [
  'Сүхбаатар', 'Хан-Уул', 'Баянзүрх', 'Баянгол', 'Чингэлтэй',
  'Сонгинохайрхан', 'Налайх', 'Багануур', 'Багахангай',
]

export const districtOptions = [['all', 'Бүх дүүрэг'], ...districts.map(name => [name, name])]
// Хайлтын утга болон API код хэвээр, харагдах нэр нь зарын төрлөөс хамаарна.
export const conditionOptions = [
  ['Тамхи татдаггүй', 'smokeFree', 'non_smoking', 'both'],
  ['Амьтан зөвшөөрнө', 'pets', 'pet_friendly', 'rooms'],
  ['Тавилгатай', 'furnished', 'furnished', 'rooms'],
  ['Wi-Fi', 'wifi', 'wifi', 'rooms'],
  ['Цэвэрч', 'clean', 'tidy', 'roommates'],
  ['Гэрээс ажилладаг', 'work', 'work_from_home', 'roommates'],
]

export const conditionsFor = kind => conditionOptions.filter(([, , , group]) =>
  !kind || group === 'both' || group === kind)

export const conditionTitle = (value, kind) =>
  kind === 'rooms' && value === 'Тамхи татдаггүй' ? 'Тамхи татахгүй орчин' : value

export function syncConditions(container, kind) {
  const available = new Set(conditionsFor(kind).map(([value]) => value))
  for (const input of container.querySelectorAll('input[name="conditions"]')) {
    const label = input.closest('label')
    input.disabled = label.hidden = !available.has(input.value)
    if (input.disabled) input.checked = false
    label.lastElementChild.textContent = conditionTitle(input.value, kind)
  }
}

// Өмнөх зарын хамааралгүй нөхцөлийг нууж, хадгалагдсан утгыг өөрчлөхгүй.
export function listingTraits(item) {
  const allowed = conditionsFor(item.kind).map(([label]) => label)
  const known = conditionOptions.map(([label]) => label)
  return [...new Set(item.traits || [])]
    .filter(label => !known.includes(label) || allowed.includes(label))
    .map(label => conditionTitle(label, item.kind))
}
