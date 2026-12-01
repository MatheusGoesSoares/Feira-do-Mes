import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const container = document.getElementById('root')
if (!container) throw new Error('#root não encontrado')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
)

/* ------------------------------------------------------------------ *
 * Service worker
 * ------------------------------------------------------------------ */

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Caminho relativo: funciona na raiz do domínio e em subpasta.
    const swUrl = new URL('sw.js', document.baseURI).href
    const scope = new URL('./', document.baseURI).href

    navigator.serviceWorker.register(swUrl, { scope }).catch((err) => {
      console.warn('Service worker não registrado:', err)
    })

    // Recarrega quando uma versão nova assume — mas não na primeiríssima
    // instalação, onde o controller aparece do nada e o reload seria à toa.
    const hadController = !!navigator.serviceWorker.controller
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return
      reloading = true
      window.location.reload()
    })
  })
}

/* Pede ao navegador para não despejar o IndexedDB se o armazenamento apertar. */
if (navigator.storage?.persist) {
  navigator.storage.persisted().then((already) => {
    if (!already) navigator.storage.persist().catch(() => {})
  })
}
