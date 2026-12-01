import { db, uid, type Item, type Trip } from './db'
import type { CategoryId, Unit } from '../lib/categories'
import { addMonths, currentMonthKey, nameKeyOf } from '../lib/format'

/**
 * Dados de exemplo: 7 meses de feiras com preços realistas e uma leve inflação
 * mês a mês, para os gráficos já nascerem com história. Tudo marcado com
 * `sample: 1` — o botão "Limpar dados de exemplo" apaga só isso.
 *
 * É determinístico (PRNG com semente fixa): rodar duas vezes dá o mesmo
 * resultado, o que evita surpresas ao comparar telas.
 */

/* --------------------------- PRNG determinístico --------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ------------------------------- Catálogo --------------------------------- */

interface Product {
  name: string
  category: CategoryId
  unit: Unit
  /** preço unitário base, há 6 meses */
  price: number
  qty: number
  /** 0..1 — chance de aparecer na feira do mês. 1 = item de toda feira */
  freq: number
  /** itens pesados no balcão: o valor costuma ser digitado como total */
  weighed?: boolean
}

const PRODUCTS: Product[] = [
  // Hortifrúti
  { name: 'Banana prata', category: 'hortifruti', unit: 'kg', price: 6.9, qty: 1.2, freq: 1, weighed: true },
  { name: 'Tomate', category: 'hortifruti', unit: 'kg', price: 8.4, qty: 1, freq: 0.9, weighed: true },
  { name: 'Batata', category: 'hortifruti', unit: 'kg', price: 5.8, qty: 2, freq: 0.9, weighed: true },
  { name: 'Cebola', category: 'hortifruti', unit: 'kg', price: 6.5, qty: 1, freq: 0.85 },
  { name: 'Alface crespa', category: 'hortifruti', unit: 'un', price: 3.5, qty: 1, freq: 0.8 },
  { name: 'Maçã gala', category: 'hortifruti', unit: 'kg', price: 11.9, qty: 1, freq: 0.7, weighed: true },
  { name: 'Cenoura', category: 'hortifruti', unit: 'kg', price: 5.5, qty: 0.5, freq: 0.6 },
  { name: 'Limão taiti', category: 'hortifruti', unit: 'kg', price: 6.9, qty: 0.5, freq: 0.5 },

  // Açougue
  { name: 'Patinho moído', category: 'acougue', unit: 'kg', price: 38.9, qty: 1, freq: 1, weighed: true },
  { name: 'Peito de frango', category: 'acougue', unit: 'kg', price: 18.5, qty: 1.5, freq: 0.9, weighed: true },
  { name: 'Linguiça toscana', category: 'acougue', unit: 'kg', price: 24.9, qty: 0.7, freq: 0.6, weighed: true },
  { name: 'Picanha', category: 'acougue', unit: 'kg', price: 79.9, qty: 1, freq: 0.25, weighed: true },

  // Frios & Laticínios
  { name: 'Leite integral', category: 'frios', unit: 'un', price: 5.29, qty: 6, freq: 1 },
  { name: 'Queijo mussarela', category: 'frios', unit: 'kg', price: 43.9, qty: 0.3, freq: 0.8, weighed: true },
  { name: 'Presunto', category: 'frios', unit: 'kg', price: 32.9, qty: 0.3, freq: 0.6, weighed: true },
  { name: 'Iogurte natural', category: 'frios', unit: 'pct', price: 9.49, qty: 1, freq: 0.7 },
  { name: 'Manteiga', category: 'frios', unit: 'un', price: 14.5, qty: 1, freq: 0.6 },
  { name: 'Requeijão', category: 'frios', unit: 'un', price: 8.9, qty: 1, freq: 0.7 },

  // Padaria
  { name: 'Pão francês', category: 'padaria', unit: 'kg', price: 16.9, qty: 0.5, freq: 1, weighed: true },
  { name: 'Pão de forma', category: 'padaria', unit: 'un', price: 9.49, qty: 1, freq: 0.6 },

  // Mercearia
  { name: 'Arroz 5kg', category: 'mercearia', unit: 'un', price: 26.9, qty: 1, freq: 1 },
  { name: 'Feijão carioca 1kg', category: 'mercearia', unit: 'un', price: 8.29, qty: 2, freq: 1 },
  { name: 'Açúcar 1kg', category: 'mercearia', unit: 'un', price: 4.39, qty: 1, freq: 0.8 },
  { name: 'Café 500g', category: 'mercearia', unit: 'un', price: 17.9, qty: 1, freq: 1 },
  { name: 'Óleo de soja', category: 'mercearia', unit: 'un', price: 7.29, qty: 2, freq: 0.9 },
  { name: 'Macarrão espaguete', category: 'mercearia', unit: 'un', price: 4.79, qty: 2, freq: 0.8 },
  { name: 'Molho de tomate', category: 'mercearia', unit: 'un', price: 3.39, qty: 3, freq: 0.8 },
  { name: 'Farinha de trigo', category: 'mercearia', unit: 'un', price: 5.29, qty: 1, freq: 0.5 },
  { name: 'Biscoito cream cracker', category: 'mercearia', unit: 'pct', price: 4.89, qty: 2, freq: 0.6 },
  { name: 'Azeite 500ml', category: 'mercearia', unit: 'un', price: 29.9, qty: 1, freq: 0.4 },

  // Congelados
  { name: 'Nuggets de frango', category: 'congelados', unit: 'pct', price: 17.5, qty: 1, freq: 0.5 },
  { name: 'Sorvete 2L', category: 'congelados', unit: 'un', price: 19.9, qty: 1, freq: 0.45 },
  { name: 'Pão de queijo congelado', category: 'congelados', unit: 'pct', price: 15.9, qty: 1, freq: 0.4 },

  // Bebidas
  { name: 'Refrigerante 2L', category: 'bebidas', unit: 'un', price: 8.79, qty: 2, freq: 0.8 },
  { name: 'Suco de uva integral', category: 'bebidas', unit: 'un', price: 14.9, qty: 1, freq: 0.5 },
  { name: 'Cerveja lata 12un', category: 'bebidas', unit: 'pct', price: 42.9, qty: 1, freq: 0.45 },
  { name: 'Água mineral 1,5L', category: 'bebidas', unit: 'un', price: 3.29, qty: 6, freq: 0.5 },

  // Limpeza & Higiene
  { name: 'Detergente', category: 'limpeza', unit: 'un', price: 2.39, qty: 4, freq: 0.9 },
  { name: 'Sabão em pó', category: 'limpeza', unit: 'un', price: 18.5, qty: 1, freq: 0.7 },
  { name: 'Papel higiênico 12un', category: 'limpeza', unit: 'pct', price: 24.5, qty: 1, freq: 0.7 },
  { name: 'Amaciante', category: 'limpeza', unit: 'un', price: 12.9, qty: 1, freq: 0.6 },
  { name: 'Sabonete 6un', category: 'limpeza', unit: 'pct', price: 9.9, qty: 1, freq: 0.5 },
  { name: 'Shampoo', category: 'limpeza', unit: 'un', price: 16.9, qty: 1, freq: 0.4 },
  { name: 'Desinfetante', category: 'limpeza', unit: 'un', price: 7.9, qty: 1, freq: 0.5 },
  { name: 'Esponja de louça', category: 'limpeza', unit: 'pct', price: 5.9, qty: 1, freq: 0.4 },
]

/** Itens da reposição do meio do mês. */
const RESTOCK = [
  'Leite integral',
  'Pão francês',
  'Banana prata',
  'Tomate',
  'Detergente',
  'Refrigerante 2L',
  'Queijo mussarela',
  'Alface crespa',
]

/* --------------------------------- Seed ----------------------------------- */

const MONTHS_BACK = 6
/** Multiplicador do tamanho da compra por mês — cria altos e baixos reais. */
const BASKET_FACTOR = [1.0, 1.06, 0.92, 1.1, 0.97, 1.04, 1.0]
const BUDGETS: Array<number | null> = [800, 800, 850, 850, 900, 900, 950]

const round2 = (n: number) => Math.round(n * 100) / 100

export async function seedSampleData(): Promise<void> {
  const rand = mulberry32(20261201)
  const base = currentMonthKey()

  const trips: Trip[] = []
  const items: Item[] = []
  const now = Date.now()

  for (let i = 0; i <= MONTHS_BACK; i++) {
    const monthsAgo = MONTHS_BACK - i // 6 … 0
    const monthKey = addMonths(base, -monthsAgo)
    const isCurrent = monthsAgo === 0

    // inflação acumulada: ~1,5% ao mês sobre o preço base
    const inflation = Math.pow(1.015, i)
    const basket = BASKET_FACTOR[i]

    /* --- feira principal do mês --- */
    const mainDate = `${monthKey}-${isCurrent ? '01' : '05'}`
    const mainTrip: Trip = {
      id: uid(),
      name: 'Feira do mês',
      date: mainDate,
      monthKey,
      budget: BUDGETS[i],
      market: i % 2 === 0 ? 'Atacadão' : 'Assaí',
      note: null,
      createdAt: now - monthsAgo * 2_592_000_000,
      updatedAt: now - monthsAgo * 2_592_000_000,
      sample: 1,
    }
    trips.push(mainTrip)

    const chosen = PRODUCTS.filter((p) => rand() < p.freq * basket)
    chosen.forEach((p, idx) => {
      // ruído de ±5% no preço + ajuste de quantidade do mês
      const noise = 1 + (rand() - 0.5) * 0.1
      const unitPrice = round2(p.price * inflation * noise)
      const qtyJitter = p.unit === 'kg' ? 1 + (rand() - 0.5) * 0.3 : 1
      const quantity = round2(Math.max(p.unit === 'kg' ? 0.2 : 1, p.qty * qtyJitter * (basket > 1 ? 1.1 : 1)))

      // No mês corrente a feira está em andamento: parte ainda não foi pega.
      const pending = isCurrent && idx % 3 === 1
      const useTotal = !!p.weighed && rand() < 0.5

      items.push({
        id: uid(),
        tripId: mainTrip.id,
        name: p.name,
        nameKey: nameKeyOf(p.name),
        category: p.category,
        qty: quantity,
        unit: p.unit,
        priceMode: useTotal ? 'total' : 'unit',
        unitPrice: pending ? null : useTotal ? null : unitPrice,
        totalPrice: pending ? null : useTotal ? round2(unitPrice * quantity) : null,
        inCart: pending ? 0 : 1,
        order: idx,
        createdAt: mainTrip.createdAt,
        updatedAt: mainTrip.createdAt,
        sample: 1,
      })
    })

    /* --- reposição do meio do mês (só em alguns meses) --- */
    if (!isCurrent && i % 2 === 1) {
      const repoDate = `${monthKey}-20`
      const repoTrip: Trip = {
        id: uid(),
        name: 'Reposição',
        date: repoDate,
        monthKey,
        budget: null,
        market: 'Mercado do bairro',
        note: null,
        createdAt: now - monthsAgo * 2_592_000_000 + 1_296_000_000,
        updatedAt: now - monthsAgo * 2_592_000_000 + 1_296_000_000,
        sample: 1,
      }
      trips.push(repoTrip)

      RESTOCK.forEach((name, idx) => {
        const p = PRODUCTS.find((x) => x.name === name)
        if (!p) return
        const noise = 1 + (rand() - 0.5) * 0.12
        const unitPrice = round2(p.price * inflation * noise)
        const quantity = p.unit === 'kg' ? round2(Math.max(0.3, p.qty * 0.6)) : Math.max(1, Math.round(p.qty / 2))

        items.push({
          id: uid(),
          tripId: repoTrip.id,
          name: p.name,
          nameKey: nameKeyOf(p.name),
          category: p.category,
          qty: quantity,
          unit: p.unit,
          priceMode: 'unit',
          unitPrice,
          totalPrice: null,
          inCart: 1,
          order: idx,
          createdAt: repoTrip.createdAt,
          updatedAt: repoTrip.createdAt,
          sample: 1,
        })
      })
    }
  }

  await db.transaction('rw', db.trips, db.items, db.meta, async () => {
    await db.trips.bulkAdd(trips)
    await db.items.bulkAdd(items)
    await db.meta.put({ key: 'seededAt', value: Date.now() })
  })
}

/** Roda o seed só na primeira abertura, e nunca depois de o usuário ter limpado. */
export async function seedIfEmpty(): Promise<void> {
  const [tripCount, cleared] = await Promise.all([
    db.trips.count(),
    db.meta.get('sampleCleared'),
  ])
  if (tripCount > 0 || cleared?.value) return
  await seedSampleData()
}
