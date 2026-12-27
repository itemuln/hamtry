import { inspectImage } from '../../utils/image-validation.js'
import { ERROR } from '../../utils/errors.js'
import { MAX_PHOTO_BYTES, PHOTO_VARIANT_DIMENSIONS, PHOTO_VARIANTS } from '../../utils/constants.js'

export async function prepareVariants(form, listingId) {
  const variants = []
  for (const variant of PHOTO_VARIANTS) {
    const file = form.get(variant)
    if (!(file instanceof File) || !file.size || file.size > MAX_PHOTO_BYTES)
      return { error: ERROR.INVALID_IMAGE }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const info = inspectImage(bytes)
    const max = PHOTO_VARIANT_DIMENSIONS[variant]
    if (Math.max(info.width, info.height) > max) return { error: ERROR.IMAGE_TOO_LARGE }
    variants.push({
      id: crypto.randomUUID(),
      key: `listings/${listingId}/${crypto.randomUUID()}/${variant}`,
      variant,
      bytes,
      ...info,
    })
  }
  return { variants }
}
