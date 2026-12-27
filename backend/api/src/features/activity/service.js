export function reportsRange(query) {
  const today = new Date().toISOString().slice(0, 10)
  const end = query.end || today
  const start = query.start || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
  const valid = (day) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  if (
    !valid(start) ||
    !valid(end) ||
    start > end ||
    end > today ||
    Date.parse(end) - Date.parse(start) > 89 * 86400000
  )
    return null
  return { start, end }
}
