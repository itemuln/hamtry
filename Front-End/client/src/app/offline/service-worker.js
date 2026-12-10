/* global __HAMTRY_VERSION__, __HAMTRY_SHELL__ */
// Build нь хувилбар болон app shell-ийн manifest-ийг оруулна. API/хувийн өгөгдөл cache-д орохгүй.
const VERSION = __HAMTRY_VERSION__
const SHELL = __HAMTRY_SHELL__
const shellCache = `hamtry-shell-${VERSION}`, assetCache = `hamtry-assets-${VERSION}`
const catalogCache = `hamtry-public-${VERSION}`
const localUrl = path => new URL(path, self.registration.scope).href
self.addEventListener('install', event => {
  event.waitUntil(caches.open(shellCache).then(cache => cache.addAll(SHELL.map(localUrl))))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => /^hamtry-(shell|assets|public)-/.test(key) && ![shellCache, assetCache, catalogCache].includes(key)).map(key => caches.delete(key)))))
})
self.addEventListener('message', event => { if (event.data?.type === 'ACTIVATE_UPDATE') void self.skipWaiting() })
async function publicAsset(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok && response.type === 'basic' && !response.headers.get('cache-control')?.includes('no-store')) {
    const size = Number(response.headers.get('content-length'))
    // Том ML binary болон хязгааргүй cache өсөлтөөс зайлсхийнэ.
    if (size > 0 && size <= 6 * 1024 * 1024) {
      const cache = await caches.open(assetCache)
      await cache.put(request, response.clone())
      const keys = await cache.keys()
      for (const key of keys.slice(0, Math.max(0, keys.length - 48))) await cache.delete(key)
    }
  }
  return response
}
async function offlinePublic(request, kind) {
  let cache
  try { cache = await caches.open(catalogCache) } catch { return fetch(request) }
  const isCard = kind === 'public-card'
  const maxAge = isCard ? 15 * 60000 : 6 * 3600000
  const fallback = await cache.match(request).catch(() => undefined)
  const fresh = fallback && Date.now() - Number(fallback.headers.get('X-Hamtry-Offline-Time')) < maxAge
  if (isCard && fresh) return fallback
  try {
    // Omit cookies even when the page is signed in. Only explicit public representations may be stored.
    const response = await fetch(new Request(request, { credentials: 'omit' }))
    if (response.status >= 500 && fresh) return fallback
    if (response.ok && response.headers.get('X-Hamtry-Offline') === kind) {
      const headers = new Headers(response.headers)
      headers.set('X-Hamtry-Offline-Time', String(Date.now()))
      try {
        await cache.put(request, new Response(response.clone().body, { status: response.status, headers }))
        const keys = await cache.keys()
        await Promise.all(keys.slice(0, Math.max(0, keys.length - 32)).map(key => cache.delete(key)))
      } catch { /* Online browsing still works if Cache Storage is full. */ }
    } else if (fallback) await cache.delete(request).catch(() => {})
    return response
  } catch {
    return fresh ? fallback : new Response(null, { status: 503 })
  }
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url), scope = new URL(self.registration.scope)
  if (event.request.method !== 'GET' || url.origin !== scope.origin) return
  const path = url.pathname.slice(scope.pathname.length)
  if (path === 'api/v1/listings' && url.search.length < 600) {
    event.respondWith(offlinePublic(event.request, 'public-catalog'))
  } else if (!url.search && event.request.destination === 'image' && /^api\/v1\/media\/public\/[\w-]+$/.test(path)) {
    event.respondWith(offlinePublic(event.request, 'public-card'))
  } else if (url.search) return
  else if (event.request.mode === 'navigate' && ['', 'index.html', 'explore.html'].includes(path)) {
    // HTML болон hashed asset нь нэг build-ийнх байна. Шинэ build-ийг зөвшөөрсний дараа идэвхжүүлнэ.
    event.respondWith(caches.open(shellCache).then(async cache => (await cache.match(localUrl(path || 'index.html'))) || fetch(event.request)))
  } else if (path.startsWith('assets/') || path.startsWith('models/')) {
    event.respondWith(publicAsset(event.request))
  }
})

// Push payloads carry no account or chat data. Open the app to read the updates.
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Hamtry', {
    body: 'Аппаа нээж шинэ мэдэгдлээ шалгаарай.',
    icon: localUrl('hamtry.svg'),
    tag: 'hamtry-activity',
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = localUrl('#notifications')
  event.waitUntil(self.clients.openWindow(url))
})
