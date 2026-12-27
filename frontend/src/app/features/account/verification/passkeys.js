import { request } from '../../../shared/http/client.js'

export function supportsPasskeys() {
  const credential = globalThis.PublicKeyCredential
  return globalThis.isSecureContext && typeof credential?.parseCreationOptionsFromJSON === 'function'
    && typeof credential.parseRequestOptionsFromJSON === 'function'
    && typeof credential.prototype.toJSON === 'function'
}

const passkeyPath = '/api/auth/passkey/'
export const listPasskeys = signal => request(passkeyPath + 'list-user-passkeys', { signal })
export const deletePasskey = (id, signal) => request(passkeyPath + 'delete-passkey', {
  method: 'POST', body: { id }, signal,
})

export async function usePasskey(action, signal) {
  const registration = action === 'registration'
  const optionType = registration ? 'register' : 'authenticate'
  const options = await request(passkeyPath + 'generate-' + optionType + '-options', { signal })
  const publicKey = registration
    ? PublicKeyCredential.parseCreationOptionsFromJSON(options)
    : PublicKeyCredential.parseRequestOptionsFromJSON(options)
  let credential
  try {
    credential = await (registration
      ? navigator.credentials.create({ publicKey, signal })
      : navigator.credentials.get({ publicKey, signal }))
  } catch (error) {
    if (error.name === 'NotAllowedError') {
      throw new Error(registration
        ? 'Passkey үүсгэх үйлдлийг цуцалсан эсвэл хугацаа дууссан.'
        : 'Passkey сонгоогүй эсвэл энэ төхөөрөмжөөс тохирох түлхүүр олдсонгүй.', { cause: error })
    }
    if (error.name === 'InvalidStateError') throw new Error('Энэ passkey бүртгэлтэй байна.', { cause: error })
    throw error
  }
  if (!credential) throw new Error('Passkey сонгоогүй байна.')
  return request(passkeyPath + 'verify-' + action, {
    method: 'POST', body: { response: credential.toJSON() }, signal,
  })
}
