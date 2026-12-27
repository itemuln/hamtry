import { createApi } from '../../../backend/api/src/app.js'
import roomPhoto from '../../tests/fixtures/room.png'
import roommatePhoto from '../../src/assets/roommate.jpg'
import { seedGuestCatalog } from '../development/demo/guest-catalog.js'

export { ChatHub } from './chat-hub.js'

const images = {
  rooms: { body: roomPhoto, mime: 'image/png', width: 512, height: 285 },
  roommates: { body: roommatePhoto, mime: 'image/jpeg', width: 1024, height: 1024 },
}
let catalogSeed
const api = createApi({ legacySelfieSandbox: true })

export default {
  async fetch(request, env, ctx) {
    // Health probes must not start or wait on catalog and R2 writes.
    if (new URL(request.url).pathname === '/api/v1/listings' && request.method === 'GET') {
      catalogSeed ??= seedGuestCatalog(env.DB, env.PHOTOS, images).catch(error => {
        catalogSeed = undefined
        console.error('Could not seed the local guest catalog:', error)
      })
      await catalogSeed
    }
    return api.fetch(request, env, ctx)
  },
}
