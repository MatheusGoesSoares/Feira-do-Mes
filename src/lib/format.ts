/** Formatação pt-BR / R$ e utilitários de data (tudo em horário local). */

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** R$ 1.234,56 */
export function brl(value: number | null | undefined): string {
  return brlFormatter.format(Number.isFinite(value as number) ? (value as number) : 0)
}

/** 1.234,56 (sem o símbolo — para dentro de campos de input) */
export function money(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return ''
  return value.toFixed(2).replace('.', ',')
}

/** R$ 1,2 mil — para eixos de gráfico, onde espaço é curto */
export function brlAxis(value: number): string {
  if (Math.abs(value) >= 1000) {
    const k = value / 1000
    return `${k.toFixed(k >= 10 ? 0 : 1).replace('.', ',')}k`
  }
  return String(Math.round(value))
}

/** Quantidade sem zeros à toa: 1 / 1,5 / 0,75 */
export function qty(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '0'
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(value)
}

export function percent(value: number, digits = 1): string {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)}%`
}

/**
 * Lê um número digitado à brasileira (ou à americana, ou misturado).
 * "12,50" → 12.5 · "1.234,56" → 1234.56 · "1.234" → 1234 · "12.5" → 12.5
 */
export function parseDecimal(input: string): number | null {
  if (input == null) return null
  const cleaned = String(input)
    .replace(/\s/g, '')
    .replace(/[^\d.,-]/g, '')
  if (!cleaned || cleaned === '-' || cleaned === ',' || cleaned === '.') return null

  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')

  let normalized: string
  if (lastComma > lastDot) {
    // vírgula é o separador decimal
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > lastComma) {
    const dots = (cleaned.match(/\./g) || []).length
    const decimals = cleaned.length - lastDot - 1
    // "1.234" ou "1.234.567" → ponto é separador de milhar
    if (dots > 1 || (decimals === 3 && lastComma === -1)) {
      normalized = cleaned.replace(/\./g, '')
    } else {
      normalized = cleaned.replace(/,/g, '')
    }
  } else {
    normalized = cleaned
  }

  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

/* ------------------------------------------------------------------ *
 * Datas — ISO 'YYYY-MM-DD', sempre local (nada de new Date(iso) que vira UTC)
 * ------------------------------------------------------------------ */

export function todayISO(): string {
  const d = new Date()
  return toISO(d)
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** '2026-12-05' → '2026-12' */
export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7)
}

export function currentMonthKey(): string {
  return monthKeyOf(todayISO())
}

const MONTHS_LONG = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]

/** '2026-12' → 'Dezembro 2026' */
export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return `${MONTHS_LONG[(m || 1) - 1]} ${y}`
}

/** '2026-12' → 'Dez' (para eixo de gráfico) */
export function monthShort(monthKey: string): string {
  const m = Number(monthKey.split('-')[1])
  return MONTHS_SHORT[(m || 1) - 1]
}

/** '2026-12' → 'Dez/26' */
export function monthShortYear(monthKey: string): string {
  const [y, m] = monthKey.split('-')
  return `${MONTHS_SHORT[Number(m) - 1]}/${y.slice(2)}`
}

/** '2026-12-05' → '05/12' */
export function dayMonth(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

/** '2026-12-05' → 'sex, 05 de dez' */
export function dateLong(iso: string): string {
  const d = fromISO(iso)
  const weekday = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()]
  return `${weekday}, ${String(d.getDate()).padStart(2, '0')} de ${MONTHS_SHORT[
    d.getMonth()
  ].toLowerCase()}`
}

/** Soma meses a uma chave 'YYYY-MM'. */
export function addMonths(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Lista contínua de meses entre dois extremos (inclusive), sem buracos. */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = []
  let cur = from
  let guard = 0
  while (cur <= to && guard++ < 600) {
    out.push(cur)
    cur = addMonths(cur, 1)
  }
  return out
}

/** Normaliza o nome do item para casar histórico de preço: "Café Pilão" ≈ "cafe pilao" */
export function nameKeyOf(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
