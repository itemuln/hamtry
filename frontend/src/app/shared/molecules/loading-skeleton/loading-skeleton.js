import './loading-skeleton.css'

// Each variant uses the same layout classes as the eventual content.
export function loadingSkeleton(kind = 'blocks') {
  const container = document.createElement('div')
  container.className = 'loading-skeleton'
  container.setAttribute('role', 'status')
  container.setAttribute('aria-label', 'Уншиж байна')
  const line = (width = '70%') => `<i class="skeleton-line" style="--line-width:${width}"></i>`
  const icon = '<i class="skeleton-icon"></i>'
  const guide = (count) => `<section class="workspace-empty-guide"><h3>${line('55%')}</h3><ol>${Array.from({length: count}, () => `<li><span>${icon}</span>${line()}</li>`).join('')}</ol><div class="skeleton-guide-action">${line('32%')}</div></section>`
  const layouts = {
    leases: `<div class="lease-status-tabs">${['Хүчинтэй', 'Хүлээгдэж буй', 'Дууссан'].map(text => `<span class="lease-status-tab skeleton-label">${text}</span>`).join('')}</div>${guide(4)}`,
    calendar: guide(3),
    escrow: guide(3),
    settings: Array.from({length: 5}, () => `<section class="notification-setting-row"><h3>${line('46%')}</h3><p>${line('88%')}</p><p>${line('35%')}</p><div class="notification-edit">${line('4rem')}</div></section>`).join(''),
    feed: `<div class="notification-row"><span class="notification-row-icon">${icon}</span><span class="notification-row-copy">${line('45%')}${line('78%')}${line('30%')}</span></div>`,
    blocks: `<div class="manage-row">${line('48%')}${line('6rem')}</div>`,
    documents: `<div class="contract-file-row"><div class="contract-file">${icon}<span>${line()}${line('40%')}</span></div></div>`,
  }
  const contents = document.createElement('div')
  contents.setAttribute('aria-hidden', 'true')
  contents.innerHTML = layouts[kind] || layouts.blocks
  container.append(contents)
  return container
}
