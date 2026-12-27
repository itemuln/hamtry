import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js'
import './empty-guide.css'

const guides = {
  leases: {
    title: 'Гэрээ хийхэд бэлэн үү?',
    steps: [['chat', 'Зарын эзэн эсвэл сонирхогчтой чатлах'], ['contract', 'Түрээсийн нөхцөлөө тохиролцох'], ['file', 'Гэрээ үүсгэх', '#dashboard/documents'], ['check', 'Хоёр тал гэрээнд гарын үсэг зурах']],
  },
  escrow: {
    title: 'Барьцааны демо данс үүсгэх',
    steps: [['contract', 'Түрээсийн нөхцөл, барьцааг тохирох'], ['check', 'Хоёр тал гэрээг баталгаажуулах'], ['shield', 'Демо барьцааны дансаа энд харах']],
  },
  calendar: {
    title: 'Уулзалт хэрхэн товлох вэ?',
    steps: [['chat', 'Харилцан яриагаа нээх'], ['calendar', 'Хуанлийн дүрсээр өдөр, цагаа санал болгох'], ['check', 'Нөгөө тал зөвшөөрөхөд энд харагдана']],
  },
}

export function emptyGuide(kind) {
  const { title, steps } = guides[kind]
  const guide = document.createElement('section')
  guide.className = 'workspace-empty-guide'
  guide.innerHTML = `<h3>${title}</h3><ol>${steps.map(([icon, label, href]) => `<li><span>${workspaceIcon(icon)}</span>${href ? `<a href="${href}">${label} →</a>` : label}</li>`).join('')}</ol><a href="#chat">Чат руу очих <span aria-hidden="true">→</span></a>`
  return guide
}
