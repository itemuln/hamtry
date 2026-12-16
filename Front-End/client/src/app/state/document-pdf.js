import { fillTextSegments, keysInText } from './document-keys.js'

async function renderDocument(buffer) {
  const { renderAsync } = await import('docx-preview')
  const container = document.createElement('div'), styles = document.createElement('div')
  await renderAsync(buffer, container, styles, {
    className: 'contract-docx', inWrapper: true, useBase64URL: true,
    ignoreLastRenderedPageBreak: false, renderHeaders: true, renderFooters: true,
    renderFootnotes: true, renderEndnotes: true, renderAltChunks: false,
  })
  return { container, styles }
}

export async function documentKeys(buffer) {
  const { container } = await renderDocument(buffer)
  await markSignatureSlots(container)
  const keys = [...container.querySelectorAll('p')].flatMap(paragraph => keysInText(paragraph.textContent || ''))
  for (const image of container.querySelectorAll('img[data-signature-role]')) keys.push(`${image.dataset.signatureRole}.signature`)
  return [...new Set(keys)]
}

export const signatureBoxUrl = role => `/contracts/signature-${role}.png`

async function markSignatureSlots(container) {
  const images = container.querySelectorAll('img')
  if (images.length) {
    await Promise.all(['owner', 'tenant'].map(async role => {
      const response = await fetch(signatureBoxUrl(role)).catch(() => null)
      if (!response?.ok) return
      const encoded = new Uint8Array(await response.arrayBuffer()).reduce((text, byte) => text + String.fromCharCode(byte), '')
      const payload = btoa(encoded)
      for (const image of images) {
        if (image.src.startsWith('data:') && image.src.slice(image.src.indexOf(',') + 1) === payload) {
          image.dataset.signatureRole = role
          image.src = `data:image/png;base64,${payload}`
        }
      }
    }))
  }
}

export async function docxToPrintHtml(buffer, values = {}, { signatureSlots = false } = {}) {
  const { container, styles } = await renderDocument(buffer)
  if (signatureSlots) await markSignatureSlots(container)
  for (const paragraph of container.querySelectorAll('p')) {
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    const filled = fillTextSegments(nodes.map(node => node.textContent), values)
    nodes.forEach((node, index) => { node.textContent = filled[index] })
  }
  const page = container.querySelector('section.contract-docx')
  const dimension = value => /^[\d.]+(pt|px|in|mm|cm)$/.test(value) ? value : ''
  const width = dimension(page?.style.width || ''), height = dimension(page?.style.minHeight || page?.style.height || '')
  const paper = width && height ? `${width} ${height}` : 'A4'
  return `<!doctype html><html><head><meta charset="utf-8">${styles.innerHTML}<style>
    @page { size: ${paper}; margin: 0; }
    html, body { margin: 0; padding: 0; background: white; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .contract-docx-wrapper { display: block; padding: 0 !important; background: white !important; }
    section.contract-docx { margin: 0 !important; box-shadow: none !important; break-after: page; }
    section.contract-docx:last-child { break-after: auto; }
  </style></head><body>${container.innerHTML}</body></html>`
}
export function pdfFilename(name) { return name.replace(/\.docx$/i, '') + '.pdf' }
