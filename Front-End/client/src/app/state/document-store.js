import { request } from './api.js'

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const MAX_DOCX_SIZE = 20 * 1024 * 1024
export function docxFileError(file) {
  if (!file || !/\.docx$/i.test(file.name)) return 'Зөвхөн .docx файл байршуулна уу.'
  if (!file.size) return 'Хоосон файл байна.'
  if (file.size > MAX_DOCX_SIZE) return 'Файлын хэмжээ 20 MB-аас хэтэрсэн байна.'
  return ''
}
export async function readDocx(file) {
  const error = docxFileError(file)
  if (error) throw new Error(error)
  const bytes = await file.arrayBuffer()
  const { default: JSZip } = await import('jszip')
  let archive
  try { archive = await JSZip.loadAsync(bytes) } catch { throw new Error('Файл зөв DOCX бүтэцтэй биш эсвэл гэмтсэн байна.') }
  if (!archive.file('[Content_Types].xml') || !archive.file('word/document.xml') || archive.file('word/vbaProject.bin')) throw new Error('Зөв Word .docx файл сонгоно уу. Macro болон бусад формат дэмжихгүй.')
  return bytes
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
