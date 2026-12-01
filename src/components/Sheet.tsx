import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconX } from './icons'

/**
 * Bottom sheet no estilo iOS.
 *
 * O detalhe que importa: no iOS o teclado encolhe o *visual viewport* mas não o
 * layout viewport, então um elemento `fixed bottom-0` some atrás do teclado.
 * Aqui a folha é reposicionada pela altura real do teclado, lida do
 * `window.visualViewport`.
 */
interface ViewportMetrics {
  /** altura que o teclado ocupa na tela; 0 quando está fechado */
  keyboard: number
  /** altura realmente visível da tela (o visual viewport) */
  height: number
}

function useViewportMetrics(active: boolean): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>({ keyboard: 0, height: 0 })

  useEffect(() => {
    if (!active) {
      setMetrics({ keyboard: 0, height: 0 })
      return
    }
    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const hidden = window.innerHeight - vv.height - vv.offsetTop
      setMetrics({
        keyboard: hidden > 24 ? Math.round(hidden) : 0,
        height: Math.round(vv.height),
      })
    }

    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [active])

  return metrics
}

/** Trava o scroll do fundo enquanto a folha está aberta. */
function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [active])
}

export interface SheetProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  /** Barra de ações fixa no rodapé da folha. */
  footer?: ReactNode
  /** Ação textual no canto esquerdo do cabeçalho (ex.: "Excluir"). */
  headerAction?: ReactNode
}

export function Sheet({ open, onClose, title, subtitle, children, footer, headerAction }: SheetProps) {
  const { keyboard, height } = useViewportMetrics(open)
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Abrir a folha sempre começa do topo — o primeiro campo é o que importa.
  useEffect(() => {
    if (open) bodyRef.current?.scrollTo({ top: 0 })
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="animate-fade-in absolute inset-0 bg-black/45"
      />

      <div
        ref={panelRef}
        className="animate-sheet-in bg-surface relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl shadow-[0_-8px_40px_rgba(0,0,0,0.25)]"
        style={{
          marginBottom: keyboard,
          // Com o teclado aberto a folha sobe. Se ela mantivesse os 88dvh,
          // cresceria para além do topo da tela e o primeiro campo — justamente
          // o que você está digitando — ficaria fora da área visível.
          maxHeight: keyboard ? Math.max(260, height - 12) : undefined,
        }}
      >
        {/* alça */}
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="bg-line-strong h-1.5 w-10 rounded-full" />
        </div>

        {(title || headerAction) && (
          <header className="border-line flex items-start gap-3 border-b px-5 pt-1 pb-3">
            <div className="min-w-0 flex-1">
              {title && <h2 className="text-ink truncate text-[17px] font-semibold">{title}</h2>}
              {subtitle && <p className="text-muted mt-0.5 truncate text-[13px]">{subtitle}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {headerAction}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="text-muted hover:text-ink press -mr-2 grid h-9 w-9 place-items-center rounded-full"
              >
                <IconX width={20} height={20} />
              </button>
            </div>
          </header>
        )}

        <div
          ref={bodyRef}
          className="scroll-touch min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
        >
          {children}
        </div>

        {footer && (
          <div
            className="border-line bg-surface border-t px-5 pt-3 pb-3"
            style={{ paddingBottom: keyboard ? 12 : 'max(env(safe-area-inset-bottom, 0px), 12px)' }}
          >
            {footer}
          </div>
        )}

        {!footer && (
          <div style={{ height: keyboard ? 0 : 'env(safe-area-inset-bottom, 0px)' }} aria-hidden />
        )}
      </div>
    </div>,
    document.body
  )
}
