import { api } from '../app.js'

export default {
  fetch(request, env, ctx) {
    return api.fetch(request, env, ctx)
  },
}
