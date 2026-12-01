import { createContext, forwardRef, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from './Sheet'
import { IconCheck } from './icons'

/* ------------------------------------------------------------------ *
 * Button
 * ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accentbg text-accentfg font-semibold active:bg-accentbg/90',
  secondary: 'bg-surface2 text-ink border border-line font-medium active:bg-line/60',
  ghost: 'text-accent font-medium active:bg-accentsoft',
  danger: 'bg-dangersoft text-danger font-semibold active:opacity-80',
  quiet: 'text-muted font-medium active:bg-surface2',
}

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-[14px] rounded-xl gap-1.5',
  md: 'h-11 px-4 text-[15px] rounded-2xl gap-2',
  lg: 'h-13 min-h-[52px] px-5 text-[16px] rounded-2xl gap-2',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  full?: boolean
  icon?: ReactNode
}

export function Button({
  variant = 'secondary',
  size = 'md',
  full,
  icon,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`press inline-flex items-center justify-center whitespace-nowrap disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ *
 * Card
 * ------------------------------------------------------------------ */

export function Card({
  className = '',
  children,
  ...rest
}: { className?: string; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-surface border-line rounded-2xl border ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-3 px-1">
      <h2 className="text-muted text-[13px] font-semibold tracking-wide uppercase">{children}</h2>
      {action}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Campos
 * ------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label?: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className="text-muted mb-1.5 block text-[13px] font-medium">{label}</span>
      )}
      {children}
      {hint && <span className="text-muted mt-1.5 block text-[12px]">{hint}</span>}
    </label>
  )
}

const INPUT_BASE =
  'w-full bg-surface2 border border-line rounded-2xl px-4 h-13 min-h-[52px] text-ink placeholder:text-muted/70 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors'

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className = '', ...rest }, ref) {
    return <input ref={ref} className={`${INPUT_BASE} ${className}`} {...rest} />
  }
)

/**
 * Campo numérico: abre o teclado decimal do iOS e aceita vírgula.
 * `inputMode="decimal"` + `pattern` é o que faz o iPhone mostrar o teclado certo.
 */
export const DecimalInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function DecimalInput({ className = '', ...rest }, ref) {
    return (
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        pattern="[0-9]*[.,]?[0-9]*"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className={`${INPUT_BASE} tabular ${className}`}
        {...rest}
      />
    )
  }
)

/* ------------------------------------------------------------------ *
 * Segmented control
 * ------------------------------------------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  badge?: ReactNode
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={`bg-surface2 border-line flex gap-1 rounded-2xl border p-1 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`press flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[14px] font-medium transition-colors ${
              active ? 'bg-surface text-ink shadow-sm' : 'text-muted'
            }`}
          >
            {opt.label}
            {opt.badge != null && (
              <span className={`text-[12px] tabular ${active ? 'text-muted' : 'text-muted/80'}`}>
                {opt.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Barra de progresso de orçamento
 * ------------------------------------------------------------------ */

export function ProgressBar({
  value,
  max,
  className = '',
}: {
  value: number
  max: number
  className?: string
}) {
  const ratio = max > 0 ? value / max : 0
  const pct = Math.max(0, Math.min(1, ratio)) * 100
  const over = ratio > 1

  return (
    <div
      className={`bg-line relative h-2 w-full overflow-hidden rounded-full ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{
          width: `${pct}%`,
          backgroundColor: over
            ? 'var(--c-danger)'
            : ratio > 0.85
              ? 'var(--c-warn)'
              : 'var(--c-accent-bg)',
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Estado vazio
 * ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && (
        <div className="bg-surface2 text-muted mb-4 grid h-14 w-14 place-items-center rounded-2xl">
          {icon}
        </div>
      )}
      <h3 className="text-ink text-[17px] font-semibold">{title}</h3>
      {description && (
        <p className="text-muted mt-1.5 max-w-[32ch] text-[14px] leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Checkbox grande (alvo de toque confortável)
 * ------------------------------------------------------------------ */

export function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <span
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition-colors ${
        checked ? 'bg-accentbg border-accentbg text-accentfg' : 'border-line-strong text-transparent'
      }`}
    >
      <IconCheck width={16} height={16} strokeWidth={3} />
    </span>
  )
}

/* ------------------------------------------------------------------ *
 * Toasts
 * ------------------------------------------------------------------ */

type ToastKind = 'info' | 'success' | 'error'
interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

const ToastCtx = createContext<(message: string, kind?: ToastKind) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const push = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, message, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top,0px))]"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`animate-fade-in pointer-events-auto max-w-[92vw] rounded-2xl px-4 py-3 text-[14px] font-medium shadow-lg ${
                t.kind === 'error'
                  ? 'bg-danger text-white'
                  : t.kind === 'success'
                    ? 'bg-accentbg text-accentfg'
                    : 'bg-ink text-page'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  )
}

export function useToast() {
  return useContext(ToastCtx)
}

/* ------------------------------------------------------------------ *
 * Confirmação (promessa + folha)
 * ------------------------------------------------------------------ */

interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

const ConfirmCtx = createContext<(opts: ConfirmOptions) => Promise<boolean>>(async () => false)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    opts: ConfirmOptions
    resolve: (v: boolean) => void
  } | null>(null)

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setState({ opts, resolve })
      }),
    []
  )

  const close = (value: boolean) => {
    state?.resolve(value)
    setState(null)
  }

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Sheet open={!!state} onClose={() => close(false)} title={state?.opts.title}>
        {state?.opts.message && (
          <p className="text-muted text-[15px] leading-relaxed">{state.opts.message}</p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <Button
            size="lg"
            full
            variant={state?.opts.destructive ? 'danger' : 'primary'}
            onClick={() => close(true)}
          >
            {state?.opts.confirmLabel ?? 'Confirmar'}
          </Button>
          <Button size="lg" full variant="quiet" onClick={() => close(false)}>
            {state?.opts.cancelLabel ?? 'Cancelar'}
          </Button>
        </div>
      </Sheet>
    </ConfirmCtx.Provider>
  )
}

export function useConfirm() {
  return useContext(ConfirmCtx)
}

/* ------------------------------------------------------------------ *
 * Hook utilitário
 * ------------------------------------------------------------------ */

/** Detecta se o app está rodando instalado na tela de início. */
export function useIsStandalone(): boolean {
  return useMemo(() => {
    if (typeof window === 'undefined') return false
    const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone
    return !!iosStandalone || window.matchMedia('(display-mode: standalone)').matches
  }, [])
}

/** Feedback tátil discreto onde o aparelho suportar. */
export function haptic() {
  try {
    navigator.vibrate?.(8)
  } catch {
    /* iOS ignora — tudo bem */
  }
}
