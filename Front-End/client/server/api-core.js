import { api } from '../../../Back-End/api/src/app.js'

export default {
  fetch(request, env, ctx) {
    return api.fetch(request, env, ctx)
  },
}
