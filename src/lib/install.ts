import { useCallback, useEffect, useState } from 'react'

/**
 * Instalação do PWA.
 *
 * No Android (Chrome/Edge/Samsung Internet) o navegador dispara
 * `beforeinstallprompt` quando o app é instalável. Segurando esse evento dá para
 * oferecer um botão "Instalar" de verdade, que abre a caixa nativa do sistema.
 *
 * O Safari do iOS não implementa nada disso — lá o caminho continua sendo
 * Compartilhar → "Adicionar à Tela de Início", feito na mão.
 *
 * O evento costuma disparar antes do React montar, então ele é capturado por um
 * script no `index.html` e guardado em `window.__installPrompt`. Este hook lê de
 * lá e também escuta, caso chegue depois.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

declare global {
  interface Window {
    __installPrompt?: BeforeInstallPromptEvent | null
  }
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

export function useInstallPrompt() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(
    () => window.__installPrompt ?? null
  )
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const onAvailable = () => setEvent(window.__installPrompt ?? null)

    const onPrompt = (e: Event) => {
      e.preventDefault()
      window.__installPrompt = e as BeforeInstallPromptEvent
      setEvent(e as BeforeInstallPromptEvent)
    }

    const onInstalled = () => {
      window.__installPrompt = null
      setEvent(null)
      setInstalled(true)
    }

    // 'install-prompt-ready' é disparado pelo script do index.html
    window.addEventListener('install-prompt-ready', onAvailable)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('install-prompt-ready', onAvailable)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async (): Promise<InstallOutcome> => {
    if (!event) return 'unavailable'
    try {
      await event.prompt()
      const { outcome } = await event.userChoice
      if (outcome === 'accepted') setInstalled(true)
      return outcome
    } catch {
      return 'unavailable'
    } finally {
      // O evento só pode ser consumido uma vez; o navegador manda outro depois.
      window.__installPrompt = null
      setEvent(null)
    }
  }, [event])

  return { canInstall: !!event && !installed, installed, install }
}

export type Platform = 'ios' | 'android' | 'other'

/** Só para escolher quais instruções mostrar primeiro. */
export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'other'
  const ua = navigator.userAgent
  if (/android/i.test(ua)) return 'android'
  // iPadOS recente se apresenta como Mac — o toque é o que o denuncia.
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'ios'
  return 'other'
}
