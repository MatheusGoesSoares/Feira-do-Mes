import { categoryColorVar, categoryOf, type CategoryId } from './categories'
import type { CategorySlice } from '../db/queries'

/**
 * Preparo das fatias do donut. Fica fora de `charts.tsx` de propósito: é lógica
 * pura, e assim a legenda (que é HTML) renderiza sem esperar o Recharts chegar.
 */

export interface DonutSlice extends CategorySlice {
  label: string
  color: string
}

/**
 * Mantém no máximo 6 fatias — acima disso as cores vizinhas embaralham.
 * O excedente soma em "Outros", em cinza neutro.
 *
 * As fatias ficam na ordem canônica das categorias (a ordem do corredor, que é
 * também a ordem validada da paleta), não na ordem de grandeza: assim filtrar um
 * mês nunca repinta as categorias que sobraram.
 */
export function foldSlices(slices: CategorySlice[], max = 6): DonutSlice[] {
  const named: DonutSlice[] = slices.map((s) => {
    const cat = categoryOf(s.category)
    return { ...s, label: cat.label, color: categoryColorVar(cat) }
  })

  if (named.length <= max) return named

  const keepIds = new Set(
    [...named]
      .sort((a, b) => b.total - a.total)
      .slice(0, max - 1)
      .map((s) => s.category)
  )

  const kept = named.filter((s) => keepIds.has(s.category))
  const rest = named.filter((s) => !keepIds.has(s.category))

  const other: DonutSlice = {
    category: 'outros' as CategoryId,
    label: 'Outros',
    color: 'var(--c-s-other)',
    total: rest.reduce((a, s) => a + s.total, 0),
    itemCount: rest.reduce((a, s) => a + s.itemCount, 0),
  }

  return [...kept, other]
}
