/* Service worker do Feira — offline-first.
 *
 * Estratégia:
 *  - navegações (abrir o app): rede primeiro, cai pro cache se estiver offline;
 *  - assets do próprio app (JS/CSS/ícones): cache primeiro + revalidação em background;
 *  - nada de terceiros é cacheado.
 *
 * Os dados do usuário NÃO passam por aqui — ficam no IndexedDB, que é persistente
 * por natureza e independe deste cache.
 */

// Subir esta versão descarta o cache antigo inteiro no activate. Suba sempre que
// uma mudança precisar chegar sem depender do navegador revalidar asset por asset.
const VERSION = 'feira-v2'
const CACHE = `${VERSION}`
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // addAll falha inteiro se um item falhar; aqui cada um é independente.
      await Promise.allSettled(APP_SHELL.map((url) => cache.add(url)))
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request

  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Navegação: tenta a rede, cai pro app shell em cache quando offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req)
          const cache = await caches.open(CACHE)
          cache.put('./index.html', fresh.clone())
          return fresh
        } catch {
          const cache = await caches.open(CACHE)
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            new Response('Offline', { status: 503, statusText: 'Offline' })
          )
        }
      })()
    )
    return
  }

  // Assets: cache primeiro, atualizando em segundo plano.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const cached = await cache.match(req)

      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') cache.put(req, res.clone())
          return res
        })
        .catch(() => undefined)

      if (cached) {
        event.waitUntil(network)
        return cached
      }

      const res = await network
      return res || new Response('', { status: 504 })
    })()
  )
})
