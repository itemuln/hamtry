import './loading-skeleton.css'

export function loadingSkeleton(count = 3) {
  const container = document.createElement('div')
  container.className = 'loading-skeleton'
  container.setAttribute('role', 'status')
  container.setAttribute('aria-label', 'Уншиж байна')
  for (let i = 0; i < count; i++) {
    const row = document.createElement('div')
    row.className = 'loading-skeleton-row'
    row.setAttribute('aria-hidden', 'true')
    row.innerHTML = '<span></span><div><i></i><i></i></div>'
    container.append(row)
  }
  return container
}
