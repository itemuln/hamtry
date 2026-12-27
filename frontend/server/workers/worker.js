import { verifyAccessToken } from '../../../backend/api/src/auth/access-token.js'
import savedTheme from '../../config/hamtry-theme.json' with { type: 'json' }
import { exportTheme, parseOverrides, themeCss } from '../../src/library/design-system/theme.js'
export { ChatHub } from './chat-hub.js'

const theme = parseOverrides(savedTheme)

// Cloudflare-ийн статик assets `Range` header-ийг дэмждэггүй (бүтэн 200 буцаана), харин PMTiles зөвхөн 206 хүлээн авна.
// Tile архивыг (≈12MB) isolate дотор нэг удаа санах ойд ачаалж, хүссэн мужийг нь өөрсдөө 206-оор буцаана.
const TILE_ARCHIVE = /^\/tiles\/[\w-]+\.pmtiles$/
const archives = new Map()
async function rangeResponse(request, env, path) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') || '')
  if (!match) return undefined
  if (!archives.has(path)) {
    archives.set(path, env.ASSETS.fetch(new Request(new URL(path, request.url))).then(
      response => response.ok ? response.arrayBuffer() : Promise.reject(new Error('missing')),
    ).catch(error => { archives.delete(path); throw error }))
  }
  let archive
  try { archive = await archives.get(path) } catch { return undefined }
  const start = Number(match[1]), end = Math.min(match[2] === '' ? archive.byteLength - 1 : Number(match[2]), archive.byteLength - 1)
  const headers = { 'Accept-Ranges': 'bytes', 'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' }
  if (start > end || start >= archive.byteLength) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${archive.byteLength}` } })
  const body = archive.slice(start, end + 1)
  return new Response(request.method === 'HEAD' ? null : body, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${archive.byteLength}`, 'Content-Length': String(body.byteLength) } })
}

export default {
  async fetch(request, env) {
    let path
    try {
      path = decodeURIComponent(new URL(request.url).pathname)
    } catch {
      return new Response('Invalid URL.', { status: 400 })
    }
    // Нэвтрэх хамгаалалтгүй editor болон дотоод actuator-ийг нийтэд гаргахгүй.
    if (/^\/(?:editor|components)(?:\.html)?(?:\/|$)/.test(path) || /^\/actuator(?:\/|$)/.test(path)) {
      return new Response('Not found.', { status: 404 })
    }
    if (path === '/api/theme' || path === '/hamtry-theme.css') {
      if (request.method === 'PUT' && path === '/api/theme') {
        return new Response('Edit the theme locally and deploy it through Git.', { status: 403 })
      }
      if (!['GET', 'HEAD'].includes(request.method)) {
        return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, HEAD' } })
      }
      const json = path === '/api/theme'
      return new Response(request.method === 'HEAD' ? null : json ? JSON.stringify(exportTheme(theme)) : themeCss(theme), {
        headers: { 'Content-Type': json ? 'application/json' : 'text/css', 'Cache-Control': 'no-store' },
      })
    }
    if (['/api/graphql', '/api/openapi.json', '/api/docs'].includes(path) ||
      ['/api/v1/', '/api/auth/', '/api/liveness/'].some(prefix => path.startsWith(prefix))) {
      const authorization = request.headers.get('Authorization')
      if (authorization && !await verifyAccessToken(env, authorization))
        return Response.json({ error: { code: 'UNAUTHORIZED' } }, { status: 401 })
      if (!env.CORE) return Response.json({ error: { code: 'CORE_UNAVAILABLE' } }, { status: 503 })
      try { return await env.CORE.fetch(request) }
      catch { return Response.json({ error: { code: 'CORE_UNAVAILABLE' } }, { status: 503 }) }
    }
    if (path === '/healthz') {
      return Response.json({ status: 'ok', service: 'hamtry-web' })
    }
    if (path.startsWith('/api/')) return new Response('Not found.', { status: 404 })
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, HEAD' } })
    }
    if (TILE_ARCHIVE.test(path) && request.headers.has('Range')) {
      const ranged = await rangeResponse(request, env, path)
      if (ranged) return ranged
    }
    // HTML handling none тохиргоонд root-ийг index.html рүү тодорхой холбоно.
    return env.ASSETS.fetch(path === '/' ? new Request(new URL('/index.html', request.url), request) : request)
  },
}
