import { useMemo, useState } from 'react'
import { Screen, TAB_BAR_HEIGHT, TopBar } from '../components/Screen'
import { Button, Card, EmptyState, ProgressBar, SectionTitle } from '../components/ui'
import { Delta } from '../components/Delta'
import { NewTripSheet } from '../components/NewTripSheet'
import { IconBasket, IconChevronRight, IconPlus, IconTarget } from '../components/icons'
import { navigate, routes } from '../lib/router'
import { groupItemsByTrip, tripTotals, useAllData, variation } from '../db/queries'
import type { Trip } from '../db/db'
import {
  addMonths,
  brl,
  currentMonthKey,
  dayMonth,
  monthLabel,
  monthShortYear,
} from '../lib/format'

interface Row {
  trip: Trip
  total: number
  itemCount: number
  cartCount: number
}

export default function HomePage() {
  const data = useAllData()
  const [newOpen, setNewOpen] = useState(false)

  const { groups, monthTotals, thisMonth, lastMonth } = useMemo(() => {
    if (!data) {
      return { groups: [] as Array<[string, Row[]]>, monthTotals: new Map<string, number>(), thisMonth: 0, lastMonth: 0 }
    }

    const byTrip = groupItemsByTrip(data.items)
    const rows: Row[] = data.trips.map((trip) => {
      const totals = tripTotals(byTrip.get(trip.id) ?? [])
      return {
        trip,
        total: totals.cartTotal,
        itemCount: totals.itemCount,
        cartCount: totals.cartCount,
      }
    })

    const map = new Map<string, Row[]>()
    for (const row of rows) {
      const arr = map.get(row.trip.monthKey)
      if (arr) arr.push(row)
      else map.set(row.trip.monthKey, [row])
    }

    const totals = new Map<string, number>()
    for (const [key, list] of map) {
      totals.set(
        key,
        list.reduce((acc, r) => acc + r.total, 0)
      )
    }

    const current = currentMonthKey()
    return {
      groups: [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)),
      monthTotals: totals,
      thisMonth: totals.get(current) ?? 0,
      lastMonth: totals.get(addMonths(current, -1)) ?? 0,
    }
  }, [data])

  const loading = !data
  const empty = !loading && data.trips.length === 0

  return (
    <>
      <TopBar
        title="Feiras"
        right={
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            aria-label="Nova feira"
            className="bg-accentbg text-accentfg press grid h-9 w-9 place-items-center rounded-full"
          >
            <IconPlus width={20} height={20} strokeWidth={2.4} />
          </button>
        }
      />

      <Screen padBottom={TAB_BAR_HEIGHT + 24}>
        {loading && <div className="text-muted py-20 text-center text-[14px]">Carregando…</div>}

        {empty && (
          <EmptyState
            icon={<IconBasket width={28} height={28} />}
            title="Nenhuma feira ainda"
            description="Crie a primeira lista e vá marcando os preços enquanto anda pelos corredores."
            action={
              <Button variant="primary" size="lg" onClick={() => setNewOpen(true)} icon={<IconPlus width={18} height={18} />}>
                Criar primeira feira
              </Button>
            }
          />
        )}

        {!loading && !empty && (
          <>
            {/* Resumo do mês corrente */}
            <button
              type="button"
              onClick={() => navigate(routes.stats())}
              className="press mb-5 block w-full text-left"
            >
              <Card className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-muted text-[13px] font-medium">
                      {monthLabel(currentMonthKey())}
                    </p>
                    <p className="text-ink mt-1 text-[32px] leading-none font-semibold">
                      {brl(thisMonth)}
                    </p>
                    <div className="mt-2">
                      <Delta
                        value={variation(thisMonth, lastMonth)}
                        suffix={`vs ${monthShortYear(addMonths(currentMonthKey(), -1))}`}
                      />
                    </div>
                  </div>
                  <IconChevronRight className="text-muted mt-1 shrink-0" width={20} height={20} />
                </div>
              </Card>
            </button>

            {/* Feiras agrupadas por mês */}
            {groups.map(([monthKey, rows]) => (
              <section key={monthKey} className="mb-6">
                <SectionTitle
                  action={
                    <span className="text-ink tabular text-[13px] font-semibold">
                      {brl(monthTotals.get(monthKey) ?? 0)}
                    </span>
                  }
                >
                  {monthLabel(monthKey)}
                </SectionTitle>

                <div className="space-y-2">
                  {rows.map((row) => (
                    <TripCard key={row.trip.id} row={row} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </Screen>

      {/* Botão flutuante, na altura do polegar */}
      {!empty && !loading && (
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          aria-label="Nova feira"
          className="bg-accentbg text-accentfg press fixed right-4 z-20 grid h-14 w-14 place-items-center rounded-full shadow-xl"
          style={{ bottom: `calc(${TAB_BAR_HEIGHT + 16}px + env(safe-area-inset-bottom, 0px))` }}
        >
          <IconPlus width={26} height={26} strokeWidth={2.4} />
        </button>
      )}

      <NewTripSheet
        open={newOpen}
        onClose={() => setNewOpen(false)}
        trips={data?.trips ?? []}
        onCreated={(id) => navigate(routes.trip(id))}
      />
    </>
  )
}

function TripCard({ row }: { row: Row }) {
  const { trip, total, itemCount, cartCount } = row
  const budget = trip.budget
  const done = itemCount > 0 && cartCount === itemCount

  return (
    <button
      type="button"
      onClick={() => navigate(routes.trip(trip.id))}
      className="press block w-full text-left"
    >
      <Card className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-ink truncate text-[16px] font-semibold">{trip.name}</h3>
              {!done && itemCount > 0 && (
                <span className="bg-accentsoft text-accent shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                  em andamento
                </span>
              )}
            </div>
            <p className="text-muted mt-0.5 truncate text-[13px]">
              {dayMonth(trip.date)}
              {trip.market ? ` · ${trip.market}` : ''}
              {itemCount > 0 ? ` · ${cartCount}/${itemCount} itens` : ' · lista vazia'}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-ink tabular text-[17px] font-semibold">{brl(total)}</p>
            {budget != null && (
              <p className="text-muted tabular text-[11px]">de {brl(budget)}</p>
            )}
          </div>

          <IconChevronRight className="text-muted shrink-0" width={18} height={18} />
        </div>

        {budget != null && budget > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <IconTarget className="text-muted shrink-0" width={14} height={14} />
            <ProgressBar value={total} max={budget} className="flex-1" />
            <span
              className="tabular shrink-0 text-[11px] font-medium"
              style={{ color: total > budget ? 'var(--c-danger)' : 'var(--c-muted)' }}
            >
              {total > budget ? `+${brl(total - budget)}` : brl(budget - total)}
            </span>
          </div>
        )}
      </Card>
    </button>
  )
}
