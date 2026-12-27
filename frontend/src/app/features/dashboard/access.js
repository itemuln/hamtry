export function dashboardAccess(listings) {
  const rooms = listings.filter(item => item.kind === 'rooms' && !item.demo)
  if (rooms.some(item => ['published', 'archived'].includes(item.status))) return 'dashboard'
  return rooms.some(item => item.status === 'draft') ? 'drafts' : null
}
