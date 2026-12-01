import type { ReactNode } from 'react'
import { navigate, routes, type Route } from '../lib/router'
import { IconBasket, IconChart, IconChevronLeft, IconSettings } from './icons'

/* ------------------------------------------------------------------ *
 * Barra superior
 * ------------------------------------------------------------------ */

export function TopBar({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: ReactNode
  subtitle?: ReactNode
  onBack?: () => void
  right?: ReactNode
}) {
  return (
    // Fundo sólido de propósito: um cabeçalho translúcido com desfoque deixa a
    // lista passando borrada por trás do título e ainda pesa no scroll do iOS.
    // (Evite escrever o nome da classe do Tailwind aqui: o scanner da v4 lê
    // comentários e geraria a utilidade sem ninguém usar.)
    <header className="safe-top bg-page border-line sticky top-0 z-30 border-b">
      <div className="gutter-x-sm flex min-h-[52px] items-center gap-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className="text-accent press -ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full"
          >
            <IconChevronLeft width={26} height={26} strokeWidth={2.2} />
          </button>
        )}

        <div className={`min-w-0 flex-1 ${onBack ? '' : 'px-2'}`}>
          <h1 className="text-ink truncate text-[18px] leading-tight font-bold">{title}</h1>
          {subtitle && <p className="text-muted truncate text-[12px] leading-tight">{subtitle}</p>}
        </div>

        {right && <div className="flex shrink-0 items-center gap-1 pr-1">{right}</div>}
      </div>
    </header>
  )
}

/** Botão redondo de ação na TopBar. */
export function BarButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="text-accent press grid h-11 w-11 place-items-center rounded-full"
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ *
 * Tab bar
 * ------------------------------------------------------------------ */

const TABS = [
  { name: 'home' as const, label: 'Feiras', href: routes.home(), Icon: IconBasket },
  { name: 'stats' as const, label: 'Evolução', href: routes.stats(), Icon: IconChart },
  { name: 'settings' as const, label: 'Ajustes', href: routes.settings(), Icon: IconSettings },
]

export const TAB_BAR_HEIGHT = 56

export function TabBar({ active }: { active: Route['name'] }) {
  return (
    <nav className="safe-bottom bg-page border-line fixed inset-x-0 bottom-0 z-30 border-t">
      <ul className="gutter-x-sm flex">
        {TABS.map(({ name, label, href, Icon }) => {
          const isActive = active === name
          return (
            <li key={name} className="flex-1">
              <button
                type="button"
                onClick={() => navigate(href)}
                aria-current={isActive ? 'page' : undefined}
                className={`press flex h-[56px] w-full flex-col items-center justify-center gap-0.5 ${
                  isActive ? 'text-accent' : 'text-muted'
                }`}
              >
                <Icon width={23} height={23} strokeWidth={isActive ? 2.1 : 1.7} />
                <span className="text-[10.5px] font-medium">{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/* ------------------------------------------------------------------ *
 * Área de conteúdo
 * ------------------------------------------------------------------ */

export function Screen({
  children,
  padBottom = 0,
}: {
  children: ReactNode
  /** espaço extra no fim, para o conteúdo não ficar embaixo de barras fixas */
  padBottom?: number
}) {
  return (
    <main className="gutter-x mx-auto w-full max-w-[560px] pt-4">
      {children}
      <div style={{ height: `calc(${padBottom}px + env(safe-area-inset-bottom, 0px))` }} aria-hidden />
    </main>
  )
}
