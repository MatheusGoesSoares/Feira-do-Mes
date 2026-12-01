import { useLiveQuery } from 'dexie-react-hooks'
import { db, hasPrice, itemTotal, itemUnitPrice, type Item, type Trip } from './db'
import { categoryOrder, type CategoryId } from '../lib/categories'
import { monthKeyOf, monthRange, nameKeyOf } from '../lib/format'

/* ------------------------------------------------------------------ *
 * Agregações puras (testáveis, sem React)
 * ------------------------------------------------------------------ */

export interface TripTotals {
  /** soma do que já está no carrinho — é o "gasto" da feira */
  cartTotal: number
  /** soma de tudo que tem preço, esteja no carrinho ou não */
  plannedTotal: number
  itemCount: number
  cartCount: number
  pendingCount: number
}

export function tripTotals(items: Item[]): TripTotals {
  let cartTotal = 0
  let plannedTotal = 0
  let cartCount = 0

  for (const it of items) {
    const total = itemTotal(it)
    if (hasPrice(it)) plannedTotal += total
    if (it.inCart === 1) {
      cartTotal += total
      cartCount++
    }
  }

  return {
    cartTotal,
    plannedTotal,
    itemCount: items.length,
    cartCount,
    pendingCount: items.length - cartCount,
  }
}

export interface MonthPoint {
  monthKey: string
  total: number
  tripCount: number
  itemCount: number
}

/** Série mensal contínua (meses sem feira entram com 0, para o gráfico não mentir). */
export function monthlySeries(trips: Trip[], items: Item[]): MonthPoint[] {
  if (trips.length === 0) return []

  const byTrip = groupItemsByTrip(items)
  const acc = new Map<string, MonthPoint>()

  for (const trip of trips) {
    const totals = tripTotals(byTrip.get(trip.id) ?? [])
    const cur = acc.get(trip.monthKey) ?? {
      monthKey: trip.monthKey,
      total: 0,
      tripCount: 0,
      itemCount: 0,
    }
    cur.total += totals.cartTotal
    cur.tripCount += 1
    cur.itemCount += totals.cartCount
    acc.set(trip.monthKey, cur)
  }

  const keys = [...acc.keys()].sort()
  const full = monthRange(keys[0], keys[keys.length - 1])

  return full.map(
    (monthKey) => acc.get(monthKey) ?? { monthKey, total: 0, tripCount: 0, itemCount: 0 }
  )
}

export function groupItemsByTrip(items: Item[]): Map<string, Item[]> {
  const map = new Map<string, Item[]>()
  for (const it of items) {
    const arr = map.get(it.tripId)
    if (arr) arr.push(it)
    else map.set(it.tripId, [it])
  }
  return map
}

export interface CategorySlice {
  category: CategoryId
  total: number
  itemCount: number
}

/** Gasto por categoria num mês — já na ordem canônica das categorias. */
export function categoryBreakdown(trips: Trip[], items: Item[], monthKey: string): CategorySlice[] {
  const tripIds = new Set(trips.filter((t) => t.monthKey === monthKey).map((t) => t.id))
  const acc = new Map<CategoryId, CategorySlice>()

  for (const it of items) {
    if (!tripIds.has(it.tripId) || it.inCart !== 1) continue
    const cur = acc.get(it.category) ?? { category: it.category, total: 0, itemCount: 0 }
    cur.total += itemTotal(it)
    cur.itemCount += 1
    acc.set(it.category, cur)
  }

  return [...acc.values()]
    .filter((s) => s.total > 0)
    .sort((a, b) => categoryOrder(a.category) - categoryOrder(b.category))
}

export interface PricePoint {
  itemId: string
  tripId: string
  tripName: string
  date: string
  monthKey: string
  unitPrice: number
  unit: string
  qty: number
  total: number
}

/** Quanto esse item custou em cada feira, do mais recente pro mais antigo. */
export function priceHistory(trips: Trip[], items: Item[], nameKey: string): PricePoint[] {
  const tripById = new Map(trips.map((t) => [t.id, t]))
  const out: PricePoint[] = []

  for (const it of items) {
    if (it.nameKey !== nameKey || !hasPrice(it)) continue
    const trip = tripById.get(it.tripId)
    if (!trip) continue
    const unitPrice = itemUnitPrice(it)
    if (unitPrice == null) continue

    out.push({
      itemId: it.id,
      tripId: trip.id,
      tripName: trip.name,
      date: trip.date,
      monthKey: trip.monthKey,
      unitPrice,
      unit: it.unit,
      qty: it.qty,
      total: itemTotal(it),
    })
  }

  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export interface Suggestion {
  name: string
  nameKey: string
  category: CategoryId
  unit: string
  lastUnitPrice: number | null
  lastDate: string | null
  uses: number
}

/** Catálogo de itens já comprados — alimenta o autocomplete e o histórico. */
export function buildCatalog(trips: Trip[], items: Item[]): Suggestion[] {
  const tripById = new Map(trips.map((t) => [t.id, t]))
  const acc = new Map<string, Suggestion & { _lastTs: string }>()

  for (const it of items) {
    const trip = tripById.get(it.tripId)
    const date = trip?.date ?? ''
    const cur = acc.get(it.nameKey)
    const unitPrice = hasPrice(it) ? itemUnitPrice(it) : null

    if (!cur) {
      acc.set(it.nameKey, {
        name: it.name,
        nameKey: it.nameKey,
        category: it.category,
        unit: it.unit,
        lastUnitPrice: unitPrice,
        lastDate: unitPrice != null ? date : null,
        uses: 1,
        _lastTs: unitPrice != null ? date : '',
      })
    } else {
      cur.uses += 1
      if (date > (cur._lastTs || '')) {
        cur.name = it.name
        cur.category = it.category
        cur.unit = it.unit
      }
      if (unitPrice != null && date >= (cur.lastDate ?? '')) {
        cur.lastUnitPrice = unitPrice
        cur.lastDate = date
        cur._lastTs = date
      }
    }
  }

  return [...acc.values()]
    .map(({ _lastTs, ...rest }) => rest)
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, 'pt-BR'))
}

/** Variação percentual entre dois valores. `null` quando a base é zero. */
export function variation(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

/* ------------------------------------------------------------------ *
 * Hooks
 * ------------------------------------------------------------------ */

export interface AllData {
  trips: Trip[]
  items: Item[]
}

/**
 * Carrega tudo de uma vez. É um app pessoal — algumas centenas de linhas —
 * então agregar em memória sai mais simples e mais rápido que fatiar por índice.
 */
export function useAllData(): AllData | undefined {
  return useLiveQuery(async () => {
    const [trips, items] = await Promise.all([db.trips.toArray(), db.items.toArray()])
    trips.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    return { trips, items }
  }, [])
}

export function useTrip(id: string | undefined): Trip | undefined | null {
  return useLiveQuery(async () => (id ? ((await db.trips.get(id)) ?? null) : null), [id])
}

export function useTripItems(tripId: string | undefined): Item[] | undefined {
  return useLiveQuery(async () => {
    if (!tripId) return []
    const items = await db.items.where('tripId').equals(tripId).toArray()
    return items.sort((a, b) => a.order - b.order)
  }, [tripId])
}

export function useHasSampleData(): boolean | undefined {
  return useLiveQuery(async () => (await db.trips.where('sample').equals(1).count()) > 0, [])
}

/** Último preço pago num item, buscando pelo nome digitado. */
export function lastPriceFor(
  catalog: Suggestion[],
  name: string
): { price: number; date: string } | null {
  const key = nameKeyOf(name)
  if (!key) return null
  const hit = catalog.find((c) => c.nameKey === key)
  if (!hit || hit.lastUnitPrice == null || !hit.lastDate) return null
  return { price: hit.lastUnitPrice, date: hit.lastDate }
}

export { monthKeyOf }
