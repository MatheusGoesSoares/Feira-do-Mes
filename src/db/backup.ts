import { db, type Item, type Trip } from './db'
import { monthKeyOf, nameKeyOf, toISO } from '../lib/format'

/**
 * Backup em JSON — a saída de emergência do app.
 *
 * Os dados vivem só no IndexedDB deste iPhone. Exportar gera um arquivo que dá
 * para guardar no iCloud Drive e reimportar em qualquer aparelho novo.
 */

export const BACKUP_VERSION = 1

export interface BackupPayload {
  app: 'feira'
  version: number
  exportedAt: string
  counts: { trips: number; items: number }
  trips: Trip[]
  items: Item[]
}

export async function buildBackup(): Promise<BackupPayload> {
  const [trips, items] = await Promise.all([db.trips.toArray(), db.items.toArray()])
  return {
    app: 'feira',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    counts: { trips: trips.length, items: items.length },
    trips,
    items,
  }
}

export function backupFileName(): string {
  return `feira-backup-${toISO(new Date())}.json`
}

export type ExportResult = 'shared' | 'downloaded' | 'copied' | 'failed'

/**
 * No iOS o caminho bom é o share sheet (dá "Salvar em Arquivos"); fora dele,
 * um download normal. Se nada funcionar, devolve o JSON para copiar na mão.
 */
export async function exportBackup(): Promise<{ result: ExportResult; json: string }> {
  const payload = await buildBackup()
  const json = JSON.stringify(payload, null, 2)
  const fileName = backupFileName()

  // 1) Share sheet do iOS com arquivo anexado
  try {
    const file = new File([json], fileName, { type: 'application/json' })
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean
      share?: (data: ShareData) => Promise<void>
    }
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      await nav.share({ files: [file], title: 'Backup do Feira' })
      return { result: 'shared', json }
    }
  } catch (err) {
    // usuário cancelou o share sheet — não é erro, mas também não salvou
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { result: 'failed', json }
    }
  }

  // 2) Download clássico
  try {
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return { result: 'downloaded', json }
  } catch {
    /* segue pro plano C */
  }

  // 3) Copiar para a área de transferência
  try {
    await navigator.clipboard.writeText(json)
    return { result: 'copied', json }
  } catch {
    return { result: 'failed', json }
  }
}

/* ------------------------------------------------------------------ *
 * Importação
 * ------------------------------------------------------------------ */

export class BackupError extends Error {}

/** Campo que existia nas versões com dados de exemplo. Só para reconhecê-lo. */
type LegacyRow = { sample?: unknown }

function asNumberOrNull(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** Valida e normaliza — um arquivo de outra versão não pode corromper o banco. */
export function parseBackup(text: string): BackupPayload {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('O arquivo não é um JSON válido.')
  }

  const data = raw as Partial<BackupPayload>
  if (!data || data.app !== 'feira' || !Array.isArray(data.trips) || !Array.isArray(data.items)) {
    throw new BackupError('Este arquivo não parece ser um backup do Feira.')
  }
  if (typeof data.version === 'number' && data.version > BACKUP_VERSION) {
    throw new BackupError(
      `Backup criado por uma versão mais nova do app (v${data.version}). Atualize o app antes de importar.`
    )
  }

  const trips: Trip[] = []
  for (const t of data.trips as Array<Trip & LegacyRow>) {
    if (!t?.id || typeof t.name !== 'string' || typeof t.date !== 'string') continue
    if (t.sample === 1) continue // backup antigo: os dados de exemplo não voltam
    trips.push({
      id: String(t.id),
      name: t.name,
      date: t.date,
      monthKey: t.monthKey || monthKeyOf(t.date),
      budget: asNumberOrNull(t.budget),
      market: t.market ?? null,
      note: t.note ?? null,
      createdAt: asNumberOrNull(t.createdAt) ?? Date.now(),
      updatedAt: asNumberOrNull(t.updatedAt) ?? Date.now(),
    })
  }

  const tripIds = new Set(trips.map((t) => t.id))
  const items: Item[] = []
  for (const it of data.items as Array<Item & LegacyRow>) {
    if (!it?.id || !it.tripId || typeof it.name !== 'string') continue
    if (it.sample === 1) continue
    if (!tripIds.has(String(it.tripId))) continue // item órfão: descarta
    items.push({
      id: String(it.id),
      tripId: String(it.tripId),
      name: it.name,
      nameKey: it.nameKey || nameKeyOf(it.name),
      category: it.category ?? 'outros',
      qty: asNumberOrNull(it.qty) ?? 1,
      unit: it.unit ?? 'un',
      priceMode: it.priceMode === 'total' ? 'total' : 'unit',
      unitPrice: asNumberOrNull(it.unitPrice),
      totalPrice: asNumberOrNull(it.totalPrice),
      inCart: it.inCart === 1 || (it.inCart as unknown) === true ? 1 : 0,
      order: asNumberOrNull(it.order) ?? 0,
      createdAt: asNumberOrNull(it.createdAt) ?? Date.now(),
      updatedAt: asNumberOrNull(it.updatedAt) ?? Date.now(),
      ...(it.sample === 1 ? { sample: 1 as const } : {}),
    })
  }

  if (trips.length === 0) throw new BackupError('O backup não contém nenhuma feira.')

  return {
    app: 'feira',
    version: BACKUP_VERSION,
    exportedAt: data.exportedAt || new Date().toISOString(),
    counts: { trips: trips.length, items: items.length },
    trips,
    items,
  }
}

export type ImportMode = 'replace' | 'merge'

export async function importBackup(
  payload: BackupPayload,
  mode: ImportMode
): Promise<{ trips: number; items: number }> {
  await db.transaction('rw', db.trips, db.items, db.meta, async () => {
    if (mode === 'replace') {
      await db.items.clear()
      await db.trips.clear()
    }
    await db.trips.bulkPut(payload.trips)
    await db.items.bulkPut(payload.items)
  })

  return { trips: payload.trips.length, items: payload.items.length }
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new BackupError('Não consegui ler o arquivo.'))
    reader.readAsText(file)
  })
}
