export const apiPort = process.env.HAMTRY_API_PORT || '8787'
export const healthUrl = 'http://127.0.0.1:' + apiPort + '/api/v1/health'

export async function probeApi(fetchApi = fetch) {
  try {
    const response = await fetchApi(healthUrl, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) return { error: 'HTTP ' + response.status }
    const data = await response.json()
    if (data.service !== 'hamtry-api' || data.status !== 'ready') {
      return { error: 'Unexpected service on port ' + apiPort }
    }
    return { ready: true }
  } catch (error) {
    return { error: error.cause?.code || error.message }
  }
}

export async function waitForApi(stopped, probe = probeApi, pause = ms => new Promise(resolve => setTimeout(resolve, ms)), now = Date.now) {
  const start = now()
  let nextReport = 10000
  while (!stopped()) {
    const result = await probe()
    if (result.ready) return true
    const elapsed = now() - start
    if (elapsed >= nextReport) {
      console.log(`Waiting for ${healthUrl} (${Math.round(elapsed / 1000)}s) — ${result.error}`)
      nextReport = elapsed + 10000
    }
    await pause(750)
  }
  return false
}
