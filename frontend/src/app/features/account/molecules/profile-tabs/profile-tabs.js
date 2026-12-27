import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js'
import './profile-tabs.css'

const tabs = [
  ['profile', '#profile', 'user', 'Миний тухай'],
  ['notifications', '#notifications', 'bell', 'Мэдэгдэл'],
  ['leases', '#dashboard/leases', 'contract', 'Миний гэрээнүүд'],
  ['calendar', '#calendar', 'calendar', 'Хуанли'],
]

export const profileTabsMarkup = () => `<nav class="profile-tabs" aria-label="Хувийн мэдээлэл" hidden>
  ${tabs.map(([id, href, icon, label]) => `<a href="${href}" data-profile-tab="${id}">${workspaceIcon(icon)}<span>${label}</span></a>`).join('')}
</nav>`
