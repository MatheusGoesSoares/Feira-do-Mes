import { useEffect, useMemo, useState } from 'react'
import { Screen, TAB_BAR_HEIGHT, TopBar } from '../components/Screen'
import { Card, EmptyState, SectionTitle, TextInput } from '../components/ui'
import { Sheet } from '../components/Sheet'
import { Delta } from '../components/Delta'
import { CategoryDonut, MonthlyChart, PriceChart } from '../components/LazyCharts'
import { DonutLegend } from '../components/DonutLegend'
import { foldSlices } from '../lib/slices'
import { IconChart, IconHistory, IconSearch } from '../components/icons'
import {
  buildCatalog,
  categoryBreakdown,
  monthlySeries,
  priceHistory,
  useAllData,
  variation,
  type PricePoint,
  type Suggestion,
} from '../db/queries'
import { itemTotal } from '../db/db'
import { categoryOf } from '../lib/categories'
import {
  addMonths,
  brl,
  currentMonthKey,
  dayMonth,
  monthLabel,
  monthShortYear,
  nameKeyOf,
} from '../lib/format'

export default function StatsPage() {
  const data = useAllData()
  const [selected, setSelected] = useState<string>(currentMonthKey())
  const [showTable, setShowTable] = useState(false)
  const [itemQuery, setItemQuery] = useState('')
  const [openItem, setOpenItem] = useState<Suggestion | null>(null)

  const series = useMemo(
    () => (data ? monthlySeries(data.trips, data.items) : []),
    [data]
  )

  // Se o mês atual ainda não tem feira, mostra o último mês com dados.
  useEffect(() => {
    if (series.length === 0) return
    const keys = series.map((s) => s.monthKey)
    if (!keys.includes(selected)) setSelected(keys[keys.length - 1])
  }, [series, selected])

  const current = series.find((s) => s.monthKey === selected)
  const previousKey = addMonths(selected, -1)
  const previous = series.find((s) => s.monthKey === previousKey)

  const slices = useMemo(() => {
    if (!data) return []
    return foldSlices(categoryBreakdown(data.trips, data.items, selected))
  }, [data, selected])

  const slicesTotal = slices.reduce((acc, s) => acc + s.total, 0)

  /* Resumo dos últimos 6 meses */
  const summary = useMemo(() => {
    const window = series.slice(-6)
    const withSpend = window.filter((m) => m.total > 0)
    const avg = withSpend.length
      ? withSpend.reduce((a, m) => a + m.total, 0) / withSpend.length
      : 0
    const peak = window.reduce(
      (best, m) => (m.total > (best?.total ?? -1) ? m : best),
      window[0]
    )
    const trips = window.reduce((a, m) => a + m.tripCount, 0)
    const spend = window.reduce((a, m) => a + m.total, 0)
    return { avg, peak, ticket: trips ? spend / trips : 0 }
  }, [series])

  /* Itens que mais pesaram no mês selecionado */
  const topItems = useMemo(() => {
    if (!data) return []
    const tripIds = new Set(data.trips.filter((t) => t.monthKey === selected).map((t) => t.id))
    const acc = new Map<string, { name: string; total: number }>()

    for (const it of data.items) {
      if (!tripIds.has(it.tripId) || it.inCart !== 1) continue
      const cur = acc.get(it.nameKey)
      const total = itemTotal(it)
      if (cur) cur.total += total
      else acc.set(it.nameKey, { name: it.name, total })
    }

    return [...acc.values()].sort((a, b) => b.total - a.total).slice(0, 6)
  }, [data, selected])

  const catalog = useMemo(() => (data ? buildCatalog(data.trips, data.items) : []), [data])

  const filteredCatalog = useMemo(() => {
    const q = nameKeyOf(itemQuery)
    const pool = catalog.filter((c) => c.lastUnitPrice != null)
    return (q ? pool.filter((c) => c.nameKey.includes(q)) : pool).slice(0, 12)
  }, [catalog, itemQuery])

  const itemHistory = useMemo(() => {
    if (!data || !openItem) return []
    return priceHistory(data.trips, data.items, openItem.nameKey)
  }, [data, openItem])

  if (!data) {
    return (
      <>
        <TopBar title="Evolução" />
        <Screen padBottom={TAB_BAR_HEIGHT}>
          <div className="text-muted py-20 text-center text-[14px]">Carregando…</div>
        </Screen>
      </>
    )
  }

  if (series.length === 0) {
    return (
      <>
        <TopBar title="Evolução" />
        <Screen padBottom={TAB_BAR_HEIGHT}>
          <EmptyState
            icon={<IconChart width={28} height={28} />}
            title="Sem dados ainda"
            description="Assim que você fechar a primeira feira, os gráficos de evolução aparecem aqui."
          />
        </Screen>
      </>
    )
  }

  return (
    <>
      <TopBar title="Evolução" subtitle="Toque numa barra para mudar o mês" />

      <Screen padBottom={TAB_BAR_HEIGHT + 24}>
        {/* Mês selecionado — o número principal */}
        <Card className="mb-4 px-4 pt-4 pb-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-muted text-[13px] font-medium">{monthLabel(selected)}</p>
              <p className="text-ink mt-1 text-[34px] leading-none font-semibold">
                {brl(current?.total ?? 0)}
              </p>
              <div className="mt-2">
                <Delta
                  value={variation(current?.total ?? 0, previous?.total ?? 0)}
                  suffix={`vs ${monthShortYear(previousKey)}`}
                />
              </div>
            </div>
            <div className="text-muted shrink-0 text-right text-[12px]">
              <p className="text-ink tabular text-[15px] font-semibold">
                {current?.tripCount ?? 0}
              </p>
              <p>{current?.tripCount === 1 ? 'feira' : 'feiras'}</p>
              <p className="text-ink tabular mt-2 text-[15px] font-semibold">
                {current?.itemCount ?? 0}
              </p>
              <p>itens</p>
            </div>
          </div>

          <div className="mt-3">
            {showTable ? (
              <MonthTable series={series} selected={selected} onSelect={setSelected} />
            ) : (
              <MonthlyChart data={series} selected={selected} onSelect={setSelected} />
            )}
          </div>

          <div className="border-line mt-1 flex justify-center border-t pt-2">
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              className="text-accent press rounded-full px-3 py-1.5 text-[13px] font-medium"
            >
              {showTable ? 'Ver gráfico' : 'Ver tabela'}
            </button>
          </div>
        </Card>

        {/* Resumo */}
        <div className="mb-5 grid grid-cols-3 gap-2">
          <StatTile label="Média 6 meses" value={brl(summary.avg)} />
          <StatTile
            label="Maior mês"
            value={brl(summary.peak?.total ?? 0)}
            foot={summary.peak ? monthShortYear(summary.peak.monthKey) : undefined}
          />
          <StatTile label="Por feira" value={brl(summary.ticket)} />
        </div>

        {/* Categorias */}
        <SectionTitle>Onde foi o dinheiro</SectionTitle>
        <Card className="mb-5 px-4 py-4">
          {slicesTotal > 0 ? (
            <>
              <CategoryDonut slices={slices} total={slicesTotal} />
              <DonutLegend slices={slices} total={slicesTotal} />
            </>
          ) : (
            <p className="text-muted py-8 text-center text-[14px]">
              Nenhum item com preço neste mês.
            </p>
          )}
        </Card>

        {/* Itens que mais pesaram */}
        {topItems.length > 0 && (
          <>
            <SectionTitle>Itens que mais pesaram</SectionTitle>
            <Card className="mb-5 px-4 py-3">
              <ul className="space-y-2.5">
                {topItems.map((it) => {
                  const share = topItems[0].total > 0 ? it.total / topItems[0].total : 0
                  return (
                    <li key={it.name}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-ink min-w-0 flex-1 truncate text-[14px]">
                          {it.name}
                        </span>
                        <span className="text-ink tabular shrink-0 text-[14px] font-medium">
                          {brl(it.total)}
                        </span>
                      </div>
                      <div className="bg-line mt-1 h-1.5 w-full overflow-hidden rounded-full">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(share * 100, 3)}%`,
                            backgroundColor: 'var(--c-s1)',
                          }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Card>
          </>
        )}

        {/* Histórico de preço por item */}
        <SectionTitle>Histórico de preços</SectionTitle>
        <Card className="px-4 py-3">
          <div className="relative mb-2">
            <IconSearch
              className="text-muted pointer-events-none absolute top-1/2 left-4 -translate-y-1/2"
              width={18}
              height={18}
            />
            <TextInput
              value={itemQuery}
              onChange={(e) => setItemQuery(e.target.value)}
              placeholder="Café, arroz, leite…"
              className="pl-11"
              type="search"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>

          {filteredCatalog.length === 0 ? (
            <p className="text-muted py-6 text-center text-[14px]">
              Nenhum item com preço registrado.
            </p>
          ) : (
            <ul className="divide-line divide-y">
              {filteredCatalog.map((c) => (
                <li key={c.nameKey}>
                  <button
                    type="button"
                    onClick={() => setOpenItem(c)}
                    className="flex w-full items-center gap-3 py-3 text-left"
                  >
                    <span aria-hidden className="shrink-0 text-[16px]">
                      {categoryOf(c.category).emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-ink block truncate text-[15px]">{c.name}</span>
                      <span className="text-muted block text-[12px]">
                        {c.uses} {c.uses === 1 ? 'compra' : 'compras'}
                      </span>
                    </span>
                    <span className="text-ink tabular shrink-0 text-[15px] font-medium">
                      {brl(c.lastUnitPrice ?? 0)}
                      <span className="text-muted font-normal">/{c.unit}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Screen>

      <PriceHistorySheet
        item={openItem}
        history={itemHistory}
        onClose={() => setOpenItem(null)}
      />
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Peças
 * ------------------------------------------------------------------ */

function StatTile({ label, value, foot }: { label: string; value: string; foot?: string }) {
  return (
    <Card className="px-3 py-3">
      <p className="text-muted text-[11px] leading-tight font-medium">{label}</p>
      <p className="text-ink mt-1.5 text-[16px] leading-none font-semibold">{value}</p>
      {foot && <p className="text-muted mt-1 text-[11px]">{foot}</p>}
    </Card>
  )
}

/** A tabela equivalente ao gráfico — mesma informação, sem depender de cor. */
function MonthTable({
  series,
  selected,
  onSelect,
}: {
  series: ReturnType<typeof monthlySeries>
  selected: string
  onSelect: (key: string) => void
}) {
  const rows = [...series].slice(-12).reverse()

  return (
    <div className="max-h-[216px] overflow-y-auto">
      <table className="w-full text-[13px]">
        <thead className="bg-surface sticky top-0">
          <tr className="text-muted text-left">
            <th className="py-1.5 font-medium">Mês</th>
            <th className="py-1.5 text-right font-medium">Total</th>
            <th className="py-1.5 text-right font-medium">Variação</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const prev = rows[i + 1]
            const v = prev ? variation(row.total, prev.total) : null
            return (
              <tr
                key={row.monthKey}
                onClick={() => onSelect(row.monthKey)}
                className={`border-line cursor-pointer border-t ${
                  row.monthKey === selected ? 'bg-accentsoft' : ''
                }`}
              >
                <td className="text-ink py-2">{monthShortYear(row.monthKey)}</td>
                <td className="text-ink tabular py-2 text-right font-medium">{brl(row.total)}</td>
                <td className="py-2 text-right">
                  <Delta value={v} size="sm" />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function PriceHistorySheet({
  item,
  history,
  onClose,
}: {
  item: Suggestion | null
  history: PricePoint[]
  onClose: () => void
}) {
  const first = history[history.length - 1]
  const last = history[0]
  const total = last && first ? variation(last.unitPrice, first.unitPrice) : null

  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={item?.name}
      subtitle={item ? `${history.length} ${history.length === 1 ? 'registro' : 'registros'}` : undefined}
    >
      {history.length === 0 ? (
        <p className="text-muted py-6 text-center text-[14px]">Sem histórico de preço.</p>
      ) : (
        <>
          {history.length >= 2 && (
            <>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-muted text-[12px]">Preço atual</p>
                  <p className="text-ink text-[26px] leading-none font-semibold">
                    {brl(last.unitPrice)}
                    <span className="text-muted text-[14px] font-normal">/{last.unit}</span>
                  </p>
                </div>
                <Delta value={total} suffix={`desde ${monthShortYear(first.monthKey)}`} size="sm" />
              </div>
              <PriceChart points={history} />
            </>
          )}

          <div className="mt-3">
            <div className="text-muted mb-1 flex items-center gap-1.5 text-[12px] font-medium">
              <IconHistory width={14} height={14} />
              Cada compra
            </div>
            <ul className="divide-line divide-y">
              {history.map((p) => (
                <li key={p.itemId} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="text-ink block text-[14px]">{p.tripName}</span>
                    <span className="text-muted block text-[12px]">
                      {dayMonth(p.date)} · {p.qty} {p.unit}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="text-ink tabular block text-[14px] font-medium">
                      {brl(p.unitPrice)}
                      <span className="text-muted font-normal">/{p.unit}</span>
                    </span>
                    <span className="text-muted tabular block text-[12px]">{brl(p.total)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Sheet>
  )
}
