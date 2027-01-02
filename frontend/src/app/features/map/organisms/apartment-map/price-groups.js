// Дэлгэцэд давхцах үнийн тэмдгүүдийг нэгтгэнэ. Сонгосон зар бүлгийн эхэнд харагдана.
export const DETAIL_ZOOM = 15.5

export function groupPrices(items, project, selected) {
  const groups = []
  const active = items.find(item => item.id === selected)
  const ordered = active ? [active, ...items.filter(item => item !== active)] : items
  for (const item of ordered) {
    const point = project(item.location)
    const group = groups.find(({ anchor }) =>
      Math.abs(anchor.x - point.x) < 98 && Math.abs(anchor.y - point.y) < 38)
    if (group) group.members.push(item)
    else groups.push({ anchor: point, members: [item] })
  }
  return groups
}
