import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { brl, brlAxis, monthShort, monthShortYear } from '../lib/format'
import type { DonutSlice } from '../lib/slices'
import type { MonthPoint, PricePoint } from '../db/queries'

/* ------------------------------------------------------------------ *
 * Tooltip
 * ------------------------------------------------------------------ */

function TooltipBox({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="bg-surface border-line rounded-xl border px-3 py-2 shadow-lg">
      <p className="text-ink text-[13px] font-semibold">{title}</p>
      {rows.map(([k, v]) => (
        <p key={k} className="text-muted mt-0.5 text-[12px]">
          {k} <span className="text-ink tabular font-medium">{v}</span>
        </p>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Evolução mensal — uma série só, ênfase no mês selecionado
 * ------------------------------------------------------------------ */

export function MonthlyChart({
  data,
  selected,
  onSelect,
}: {
  data: MonthPoint[]
  selected: string
  onSelect: (monthKey: string) => void
}) {
  const rows = useMemo(
    () => data.slice(-12).map((d) => ({ ...d, label: monthShort(d.monthKey) })),
    [data]
  )

  if (rows.length === 0) return null

  const maxTotal = Math.max(...rows.map((r) => r.total), 1)

  return (
    <div className="h-[216px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          margin={{ top: 22, right: 4, bottom: 0, left: -12 }}
          barCategoryGap="22%"
          onClick={(e) => {
            const key = e?.activePayload?.[0]?.payload?.monthKey
            if (key) onSelect(key)
          }}
        >
          <CartesianGrid vertical={false} stroke="var(--c-grid)" strokeWidth={1} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: 'var(--c-axis)' }}
            tick={{ fill: 'var(--c-muted)', fontSize: 11 }}
            interval={0}
            minTickGap={0}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            tickCount={4}
            domain={[0, Math.ceil(maxTotal / 100) * 100]}
            tickFormatter={(v: number) => brlAxis(v)}
            tick={{ fill: 'var(--c-muted)', fontSize: 11 }}
          />
          <Tooltip
            cursor={{ fill: 'var(--c-grid)', fillOpacity: 0.4 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as MonthPoint
              return (
                <TooltipBox
                  title={monthShortYear(p.monthKey)}
                  rows={[
                    ['Total', brl(p.total)],
                    ['Feiras', String(p.tripCount)],
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell
                key={r.monthKey}
                fill={r.monthKey === selected ? 'var(--c-s1)' : 'var(--c-s-muted)'}
                cursor="pointer"
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Distribuição por categoria
 * ------------------------------------------------------------------ */

export function CategoryDonut({ slices, total }: { slices: DonutSlice[]; total: number }) {
  if (slices.length === 0) return null

  return (
    <div className="relative h-[184px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Pie
            data={slices}
            dataKey="total"
            nameKey="label"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={1.5}
            startAngle={90}
            endAngle={-270}
            stroke="var(--c-chart-surface)"
            strokeWidth={2}
            isAnimationActive={false}
          >
            {slices.map((s) => (
              <Cell key={s.category} fill={s.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as DonutSlice
              const share = total > 0 ? (p.total / total) * 100 : 0
              return (
                <TooltipBox
                  title={p.label}
                  rows={[
                    ['Gasto', brl(p.total)],
                    ['Fatia', `${share.toFixed(1).replace('.', ',')}%`],
                  ]}
                />
              )
            }}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-muted text-[11px] font-medium tracking-wide uppercase">Total</span>
        <span className="text-ink text-[19px] font-semibold">{brl(total)}</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Histórico de preço de um item
 * ------------------------------------------------------------------ */

export function PriceChart({ points }: { points: PricePoint[] }) {
  // do mais antigo para o mais novo, que é como se lê um gráfico de tempo
  const rows = useMemo(
    () =>
      [...points]
        .reverse()
        .slice(-10)
        .map((p) => ({ ...p, label: monthShortYear(p.monthKey) })),
    [points]
  )

  if (rows.length < 2) return null

  const values = rows.map((r) => r.unitPrice)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = Math.max((max - min) * 0.25, max * 0.05, 0.5)

  return (
    <div className="h-[150px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 12, right: 12, bottom: 0, left: -14 }}>
          <CartesianGrid vertical={false} stroke="var(--c-grid)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: 'var(--c-axis)' }}
            tick={{ fill: 'var(--c-muted)', fontSize: 11 }}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            tickCount={3}
            domain={[Math.max(0, min - pad), max + pad]}
            tickFormatter={(v: number) => brlAxis(v)}
            tick={{ fill: 'var(--c-muted)', fontSize: 11 }}
          />
          <Tooltip
            cursor={{ stroke: 'var(--c-axis)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as PricePoint & { label: string }
              return (
                <TooltipBox
                  title={p.label}
                  rows={[
                    [`Preço / ${p.unit}`, brl(p.unitPrice)],
                    ['Pago', brl(p.total)],
                  ]}
                />
              )
            }}
          />
          <Line
            type="monotone"
            dataKey="unitPrice"
            stroke="var(--c-s1)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--c-s1)', stroke: 'var(--c-chart-surface)', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: 'var(--c-s1)', stroke: 'var(--c-chart-surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
