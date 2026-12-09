import { createApi } from '../../../Back-End/api/src/app.js'
import roomPhoto from '../tests/fixtures/room.png'
import roommatePhoto from '../src/assets/roommate.jpg'
import { seedGuestCatalog } from '../dev/guest-catalog.js'

export { ChatHub } from './chat-hub.js'

const images = {
  rooms: { body: roomPhoto, mime: 'image/png', width: 512, height: 285 },
  roommates: { body: roommatePhoto, mime: 'image/jpeg', width: 1024, height: 1024 },
}
let catalogReady = false
const api = createApi({ legacySelfieSandbox: true })

export default {
  async fetch(request, env, ctx) {
    if (!catalogReady) {
      try {
        await seedGuestCatalog(env.DB, env.PHOTOS, images)
        catalogReady = true
      } catch (error) {
        console.error('Could not seed the local guest catalog:', error)
      }
    }
    return api.fetch(request, env, ctx)
  },
}
