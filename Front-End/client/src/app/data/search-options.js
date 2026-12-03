export const districts = [
  'Сүхбаатар', 'Хан-Уул', 'Баянзүрх', 'Баянгол', 'Чингэлтэй',
  'Сонгинохайрхан', 'Налайх', 'Багануур', 'Багахангай',
]

export const districtOptions = [['all', 'Бүх дүүрэг'], ...districts.map(name => [name, name])]
export const conditionOptions = [
  ['Тамхи татдаггүй', 'smokeFree'],
  ['Амьтан зөвшөөрнө', 'pets'],
  ['Тавилгатай', 'furnished'],
  ['Wi-Fi', 'wifi'],
  ['Цэвэрч', 'clean'],
  ['Гэрээс ажилладаг', 'work'],
]
