// Static host for the Flux demo build. It only serves the uploaded files.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request)
  },
}
