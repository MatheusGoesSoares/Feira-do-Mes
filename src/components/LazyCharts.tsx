import { Suspense, lazy } from 'react'
import type { MonthPoint, PricePoint } from '../db/queries'
import type { DonutSlice } from '../lib/slices'

/**
 * O Recharts sozinho pesa mais que o resto do app inteiro. Carregá-lo sob
 * demanda deixa a abertura instantânea — que é o que importa quando você puxa o
 * celular no meio do corredor do mercado.
 *
 * Enquanto o pacote chega, fica um bloco do tamanho exato do gráfico: nada
 * pula de lugar quando ele aparece.
 */

function ChartSkeleton({ height }: { height: number }) {
  return (
    <div className="bg-surface2 w-full animate-pulse rounded-xl" style={{ height }} aria-hidden />
  )
}

const MonthlyChartInner = lazy(() =>
  import('./charts').then((m) => ({ default: m.MonthlyChart }))
)

const CategoryDonutInner = lazy(() =>
  import('./charts').then((m) => ({ default: m.CategoryDonut }))
)

const PriceChartInner = lazy(() => import('./charts').then((m) => ({ default: m.PriceChart })))

export function MonthlyChart(props: {
  data: MonthPoint[]
  selected: string
  onSelect: (monthKey: string) => void
}) {
  return (
    <Suspense fallback={<ChartSkeleton height={216} />}>
      <MonthlyChartInner {...props} />
    </Suspense>
  )
}

export function CategoryDonut(props: { slices: DonutSlice[]; total: number }) {
  return (
    <Suspense fallback={<ChartSkeleton height={184} />}>
      <CategoryDonutInner {...props} />
    </Suspense>
  )
}

export function PriceChart(props: { points: PricePoint[] }) {
  return (
    <Suspense fallback={<ChartSkeleton height={150} />}>
      <PriceChartInner {...props} />
    </Suspense>
  )
}
