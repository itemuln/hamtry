import { DOCX_MIME } from '../../../state/document-store.js'
import { money } from '../../../state/model.js'

export function contractText(data) {
  return [
    'ӨРӨӨ ТҮРЭЭСЛЭХ ГЭРЭЭ · ТӨСӨЛ',
    'Зар — ' + data.listing_title,
    'Түрээслүүлэгч — ' + (data.owner_name || '________________'),
    'Түрээслэгч — ' + (data.seeker_name || '________________'),
    '',
    '1. Түрээс ' + data.start_date + '-нд эхэлж, ' + data.months + ' сар үргэлжилнэ.',
    '2. Сарын түрээс ' + money(data.rent) + '.',
    '3. Барьцаа ' + money(data.deposit) + '.',
    '4. Нэмэлт нөхцөл',
    data.terms || 'Байхгүй',
    '',
    'Түрээслүүлэгчийн гарын үсэг __________',
    'Түрээслэгчийн гарын үсэг __________',
    'Гэрээний дугаар ' + data.id,
  ].join('\n')
}

export async function contractDocx(data) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  </Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  </Relationships>`,
  )
  const lines = contractText(data)
    .split('\n')
    .map((line, i) => {
      const text = line
        .replace(/[^\t\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
      const title = i === 0 ? '<w:rPr><w:b/><w:sz w:val="30"/></w:rPr>' : ''
      return `<w:p><w:r>${title}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
    })
  zip.file(
    'word/document.xml',
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.join('')}</w:body></w:document>`,
  )
  return zip.generateAsync({ type: 'blob', mimeType: DOCX_MIME })
}

export async function downloadContract(data) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await contractDocx(data))
  link.download = 'Hamtry-' + data.id + '.docx'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
