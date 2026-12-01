import Dexie, { type Table } from 'dexie'
import { DEFAULT_CATEGORY, DEFAULT_UNIT, guessCategory, type CategoryId, type Unit } from '../lib/categories'
import { monthKeyOf, nameKeyOf, todayISO } from '../lib/format'

/* ------------------------------------------------------------------ *
 * Modelo
 * ------------------------------------------------------------------ */

export interface Trip {
  id: string
  /** "Feira do mês", "Reposição"… */
  name: string
  /** ISO local 'YYYY-MM-DD' */
  date: string
  /** 'YYYY-MM' — desnormalizado só para indexar/agrupar rápido */
  monthKey: string
  /** meta de gasto, opcional */
  budget: number | null
  market: string | null
  note: string | null
  createdAt: number
  updatedAt: number
}

export type PriceMode = 'unit' | 'total'

export interface Item {
  id: string
  tripId: string
  name: string
  /** nome normalizado — é a chave do histórico de preço entre feiras */
  nameKey: string
  category: CategoryId
  qty: number
  unit: Unit
  /** 'unit' = informo o valor unitário · 'total' = informo quanto deu no total */
  priceMode: PriceMode
  unitPrice: number | null
  totalPrice: number | null
  /** 0/1 em vez de boolean porque o IndexedDB não indexa boolean */
  inCart: 0 | 1
  order: number
  createdAt: number
  updatedAt: number
}

export interface MetaRow {
  key: string
  value: unknown
}

/* ------------------------------------------------------------------ *
 * Banco
 * ------------------------------------------------------------------ */

class FeiraDB extends Dexie {
  trips!: Table<Trip, string>
  items!: Table<Item, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super('feira')

    this.version(1).stores({
      trips: 'id, monthKey, date, createdAt, sample',
      items: 'id, tripId, nameKey, category, inCart, sample',
      meta: 'key',
    })

    // v2 — os dados de exemplo saíram do app. Esta versão derruba o índice que
    // existia só por causa deles e apaga o que tiver sobrado em aparelhos que
    // já abriram a versão anterior. Roda sozinha, uma vez.
    this.version(2)
      .stores({
        trips: 'id, monthKey, date, createdAt',
        items: 'id, tripId, nameKey, category, inCart',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        const isSample = (row: { sample?: unknown }) => row.sample === 1
        await tx.table('items').filter(isSample).delete()
        await tx.table('trips').filter(isSample).delete()
        await tx.table('meta').bulkDelete(['sampleCleared', 'seededAt'])
      })
  }
}

export const db = new FeiraDB()

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/* ------------------------------------------------------------------ *
 * Cálculo de valores
 * ------------------------------------------------------------------ */

/** Quanto este item custou (0 se ainda não tem preço). */
export function itemTotal(item: Pick<Item, 'priceMode' | 'unitPrice' | 'totalPrice' | 'qty'>): number {
  if (item.priceMode === 'total') return item.totalPrice ?? 0
  const q = Number.isFinite(item.qty) ? item.qty : 0
  return (item.unitPrice ?? 0) * q
}

/** Preço por unidade, mesmo quando o valor foi digitado como total. */
export function itemUnitPrice(
  item: Pick<Item, 'priceMode' | 'unitPrice' | 'totalPrice' | 'qty'>
): number | null {
  if (item.priceMode === 'unit') return item.unitPrice ?? null
  if (item.totalPrice == null) return null
  const q = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 1
  return item.totalPrice / q
}

export function hasPrice(item: Pick<Item, 'priceMode' | 'unitPrice' | 'totalPrice'>): boolean {
  return item.priceMode === 'total' ? item.totalPrice != null : item.unitPrice != null
}

/* ------------------------------------------------------------------ *
 * Mutações — tudo que escreve no banco passa por aqui
 * ------------------------------------------------------------------ */

export async function createTrip(input: {
  name: string
  date?: string
  budget?: number | null
  market?: string | null
}): Promise<string> {
  const date = input.date || todayISO()
  const now = Date.now()
  const trip: Trip = {
    id: uid(),
    name: input.name.trim() || 'Feira',
    date,
    monthKey: monthKeyOf(date),
    budget: input.budget ?? null,
    market: input.market?.trim() || null,
    note: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.trips.add(trip)
  return trip.id
}

export async function updateTrip(id: string, patch: Partial<Trip>): Promise<void> {
  const next: Partial<Trip> = { ...patch, updatedAt: Date.now() }
  if (patch.date) next.monthKey = monthKeyOf(patch.date)
  await db.trips.update(id, next)
}

export async function deleteTrip(id: string): Promise<void> {
  await db.transaction('rw', db.trips, db.items, async () => {
    await db.items.where('tripId').equals(id).delete()
    await db.trips.delete(id)
  })
}

/**
 * Duplica uma feira. Por padrão leva só a lista (nomes, categorias, quantidades)
 * e zera os preços — que é como a feira do mês seguinte realmente começa.
 */
export async function duplicateTrip(
  sourceId: string,
  opts: { name: string; date?: string; keepPrices?: boolean; keepBudget?: boolean }
): Promise<string> {
  const source = await db.trips.get(sourceId)
  if (!source) throw new Error('Feira não encontrada')

  const date = opts.date || todayISO()
  const now = Date.now()
  const newId = uid()

  const sourceItems = await db.items.where('tripId').equals(sourceId).toArray()
  sourceItems.sort((a, b) => a.order - b.order)

  const newTrip: Trip = {
    id: newId,
    name: opts.name.trim() || source.name,
    date,
    monthKey: monthKeyOf(date),
    budget: opts.keepBudget ? source.budget : null,
    market: source.market,
    note: null,
    createdAt: now,
    updatedAt: now,
  }

  const newItems: Item[] = sourceItems.map((it, i) => ({
    id: uid(),
    tripId: newId,
    name: it.name,
    nameKey: it.nameKey,
    category: it.category,
    qty: it.qty,
    unit: it.unit,
    priceMode: it.priceMode,
    unitPrice: opts.keepPrices ? it.unitPrice : null,
    totalPrice: opts.keepPrices ? it.totalPrice : null,
    inCart: 0,
    order: i,
    createdAt: now,
    updatedAt: now,
  }))

  await db.transaction('rw', db.trips, db.items, async () => {
    await db.trips.add(newTrip)
    if (newItems.length) await db.items.bulkAdd(newItems)
  })

  return newId
}

export async function addItem(
  tripId: string,
  input: {
    name: string
    category?: CategoryId
    qty?: number
    unit?: Unit
    priceMode?: PriceMode
    unitPrice?: number | null
    totalPrice?: number | null
    inCart?: boolean
  }
): Promise<string> {
  const name = input.name.trim()
  if (!name) throw new Error('Informe o nome do item')

  const last = await db.items.where('tripId').equals(tripId).reverse().sortBy('order')
  const nextOrder = last.length ? last[0].order + 1 : 0
  const now = Date.now()

  const item: Item = {
    id: uid(),
    tripId,
    name,
    nameKey: nameKeyOf(name),
    category: input.category ?? guessCategory(name) ?? DEFAULT_CATEGORY,
    qty: input.qty ?? 1,
    unit: input.unit ?? DEFAULT_UNIT,
    priceMode: input.priceMode ?? 'unit',
    unitPrice: input.unitPrice ?? null,
    totalPrice: input.totalPrice ?? null,
    inCart: input.inCart ? 1 : 0,
    order: nextOrder,
    createdAt: now,
    updatedAt: now,
  }

  await db.items.add(item)
  return item.id
}

export async function updateItem(id: string, patch: Partial<Item>): Promise<void> {
  const next: Partial<Item> = { ...patch, updatedAt: Date.now() }
  if (patch.name != null) next.nameKey = nameKeyOf(patch.name)
  await db.items.update(id, next)
}

export async function deleteItem(id: string): Promise<void> {
  await db.items.delete(id)
}

export async function setInCart(id: string, inCart: boolean): Promise<void> {
  await db.items.update(id, { inCart: inCart ? 1 : 0, updatedAt: Date.now() })
}

/** Desmarca tudo — útil para reaproveitar a lista numa nova ida ao mercado. */
export async function uncheckAll(tripId: string): Promise<void> {
  const ids = await db.items.where('tripId').equals(tripId).primaryKeys()
  await db.transaction('rw', db.items, async () => {
    for (const id of ids) await db.items.update(id, { inCart: 0, updatedAt: Date.now() })
  })
}

/* ------------------------------------------------------------------ *
 * Limpeza
 * ------------------------------------------------------------------ */

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.trips, db.items, db.meta, async () => {
    await db.items.clear()
    await db.trips.clear()
    await db.meta.clear()
  })
}
