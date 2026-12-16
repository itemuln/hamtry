import { request } from './api.js'
import { fillTextSegments, keysInText } from './document-keys.js'

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const MAX_DOCX_SIZE = 20 * 1024 * 1024
export function docxFileError(file) {
  if (!file || !/\.docx$/i.test(file.name)) return 'Зөвхөн .docx файл байршуулна уу.'
  if (!file.size) return 'Хоосон файл байна.'
  if (file.size > MAX_DOCX_SIZE) return 'Файлын хэмжээ 20 MB-аас хэтэрсэн байна.'
  return ''
}
async function openDocx(bytes) {
  const { default: JSZip } = await import('jszip')
  let archive
  try { archive = await JSZip.loadAsync(bytes) } catch { throw new Error('Файл зөв DOCX бүтэцтэй биш эсвэл гэмтсэн байна.') }
  if (!archive.file('[Content_Types].xml') || !archive.file('word/document.xml') || archive.file('word/vbaProject.bin')) throw new Error('Зөв Word .docx файл сонгоно уу. Macro болон бусад формат дэмжихгүй.')
  return archive
}
export async function readDocx(file) {
  const error = docxFileError(file)
  if (error) throw new Error(error)
  const bytes = await file.arrayBuffer()
  await openDocx(bytes)
  return bytes
}

export async function fillContractDocx(file, values) {
  const error = docxFileError(file)
  if (error) throw new Error(error)
  const archive = await openDocx(await file.arrayBuffer())
  const parser = new DOMParser(), serializer = new XMLSerializer()
  const missing = new Set()
  let replaced = false
  for (const entry of archive.file(/^word\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml$/)) {
    const xml = parser.parseFromString(await entry.async('string'), 'application/xml')
    if (xml.querySelector('parsererror')) throw new Error('Гэрээний DOCX бүтэц гэмтсэн байна.')
    const ns = xml.documentElement.namespaceURI
    let modified = false
    for (const paragraph of xml.getElementsByTagNameNS(ns, 'p')) {
      const nodes = [...paragraph.getElementsByTagNameNS(ns, 't')].filter(node => node.closest('p') === paragraph)
      const segments = nodes.map(node => node.textContent)
      for (const key of keysInText(segments.join(''))) {
        if (!Object.hasOwn(values, key) || !values[key]) missing.add(key)
      }
      fillTextSegments(segments, values).forEach((value, index) => {
        if (value === segments[index]) return
        nodes[index].textContent = value
        nodes[index].setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
        modified = true
      })
    }
    if (modified) {
      archive.file(entry.name, serializer.serializeToString(xml))
      replaced = true
    }
  }
  if (!replaced) throw new Error('Бөглөх түлхүүр олдсонгүй. Загварт {owner.name}, {tenant.name} эсвэл {listing.title} оруулна уу.')
  return { blob: await archive.generateAsync({ type: 'blob', mimeType: DOCX_MIME, compression: 'DEFLATE' }), missing: [...missing] }
}
const collection = '/api/v1/me/documents'
const documentPath = id => `${collection}/${encodeURIComponent(id)}`

export const listDocuments = async () => (await request(collection)).data

export async function getDocument(id) {
  const response = await fetch(documentPath(id), { cache: 'no-store' })
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error('Баримт бичгийг нээж чадсангүй.')
  const filename = response.headers.get('Content-Disposition').split("''")[1]
  const buffer = await response.arrayBuffer()
  return {
    id, buffer, name: decodeURIComponent(filename), size: buffer.byteLength,
    updatedAt: Number(response.headers.get('X-Document-Updated-At')),
  }
}

export function putDocument(record, { create = false } = {}) {
  const body = new FormData()
  body.append('file', new Blob([record.buffer], { type: DOCX_MIME }), record.name)
  return request(documentPath(record.id), { method: create ? 'POST' : 'PUT', body })
}

export const deleteDocument = id => request(documentPath(id), { method: 'DELETE' })
