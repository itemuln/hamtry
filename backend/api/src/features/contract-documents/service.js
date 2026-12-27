export const MAX_DOCX_SIZE = 20 * 1024 * 1024

export async function validDocument(file) {
  if (
    !(file instanceof File) ||
    file.name.length > 180 ||
    !/\.docx$/i.test(file.name) ||
    file.size < 4 ||
    file.size > MAX_DOCX_SIZE
  )
    return false
  const signature = new DataView(await file.slice(0, 4).arrayBuffer())
  return signature.getUint32(0) === 0x504b0304
}
