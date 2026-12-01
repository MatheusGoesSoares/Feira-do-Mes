import { useEffect, useState } from 'react'

/**
 * Roteador por hash, em ~50 linhas.
 *
 * Hash em vez de History API porque o app roda como PWA standalone e pode ser
 * hospedado em subpasta — com `#/` não existe 404 em refresh nem configuração
 * de rewrite no servidor.
 */

export type Route =
  | { name: 'home' }
  | { name: 'trip'; id: string }
  | { name: 'stats' }
  | { name: 'settings' }

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/^\/+/, '')
  const parts = path.split('/').filter(Boolean)

  if (parts.length === 0) return { name: 'home' }
  if (parts[0] === 'feira' && parts[1]) return { name: 'trip', id: decodeURIComponent(parts[1]) }
  if (parts[0] === 'estatisticas') return { name: 'stats' }
  if (parts[0] === 'ajustes') return { name: 'settings' }
  return { name: 'home' }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return route
}

export function navigate(path: string, opts?: { replace?: boolean }) {
  const target = path.startsWith('#') ? path : `#${path}`
  if (opts?.replace) {
    window.history.replaceState(null, '', target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = target
  }
}

export function goBack(fallback = '/') {
  if (window.history.length > 1) window.history.back()
  else navigate(fallback, { replace: true })
}

export const routes = {
  home: () => '/',
  trip: (id: string) => `/feira/${encodeURIComponent(id)}`,
  stats: () => '/estatisticas',
  settings: () => '/ajustes',
}
