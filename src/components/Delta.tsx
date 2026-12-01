import { IconArrowDown, IconArrowUp, IconMinus } from './icons'
import { percent } from '../lib/format'

/**
 * Indicador de variação. Gastar mais é "ruim", então subida é vermelha e queda
 * é verde — mas a seta e o texto carregam o sentido junto com a cor, nunca a
 * cor sozinha.
 */
export function Delta({
  value,
  suffix,
  size = 'md',
}: {
  /** variação percentual; `null` quando não há base de comparação */
  value: number | null
  suffix?: string
  size?: 'sm' | 'md'
}) {
  const text = size === 'sm' ? 'text-[12px]' : 'text-[13px]'
  const iconSize = size === 'sm' ? 13 : 15

  if (value == null) {
    return (
      <span className={`text-muted inline-flex items-center gap-1 ${text}`}>
        <IconMinus width={iconSize} height={iconSize} />
        sem base de comparação
      </span>
    )
  }

  const flat = Math.abs(value) < 0.5
  const up = value > 0
  const color = flat ? 'var(--c-muted)' : up ? 'var(--c-up)' : 'var(--c-down)'
  const Icon = flat ? IconMinus : up ? IconArrowUp : IconArrowDown
  const label = flat ? 'estável' : `${up ? '+' : '−'}${percent(Math.abs(value))}`

  return (
    <span className={`inline-flex items-center gap-1 font-medium ${text}`} style={{ color }}>
      <Icon width={iconSize} height={iconSize} strokeWidth={2.2} />
      {label}
      {suffix && <span className="text-muted font-normal">{suffix}</span>}
    </span>
  )
}
