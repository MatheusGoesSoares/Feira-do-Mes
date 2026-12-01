import { useEffect, useMemo, useState } from 'react'
import { Screen, TopBar } from '../components/Screen'
import {
  Button,
  Card,
  CheckCircle,
  DecimalInput,
  EmptyState,
  Field,
  ProgressBar,
  Segmented,
  TextInput,
  haptic,
  useConfirm,
  useToast,
} from '../components/ui'
import { Sheet } from '../components/Sheet'
import { ItemEditorSheet } from '../components/ItemEditorSheet'
import { NewTripSheet } from '../components/NewTripSheet'
import {
  IconBasket,
  IconCopy,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTrash,
  IconX,
} from '../components/icons'
import { goBack, navigate, routes } from '../lib/router'
import {
  buildCatalog,
  tripTotals,
  useAllData,
  useTrip,
  useTripItems,
} from '../db/queries'
import {
  deleteTrip,
  hasPrice,
  itemTotal,
  itemUnitPrice,
  setInCart,
  uncheckAll,
  updateTrip,
  type Item,
} from '../db/db'
import { categoryColorVar, categoryOf, categoryOrder } from '../lib/categories'
import { brl, dateLong, nameKeyOf, parseDecimal, money, qty as fmtQty } from '../lib/format'

type Filter = 'pending' | 'cart' | 'all'

export default function TripPage({ tripId }: { tripId: string }) {
  const trip = useTrip(tripId)
  const items = useTripItems(tripId)
  const all = useAllData()
  const toast = useToast()

  const [filter, setFilter] = useState<Filter>('pending')
  const [query, setQuery] = useState('')
  const [grouped, setGrouped] = useState(true)
  const [editing, setEditing] = useState<Item | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)

  // Feira apagada em outra aba / backup restaurado: volta pra home.
  useEffect(() => {
    if (trip === null) navigate(routes.home(), { replace: true })
  }, [trip])

  const list = items ?? []
  const totals = useMemo(() => tripTotals(list), [list])

  const catalog = useMemo(
    () => (all ? buildCatalog(all.trips, all.items) : []),
    [all]
  )
  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.nameKey, c])), [catalog])

  /* Filtro + busca + agrupamento */
  const sections = useMemo(() => {
    const q = nameKeyOf(query)
    const filtered = list.filter((it) => {
      if (filter === 'pending' && it.inCart === 1) return false
      if (filter === 'cart' && it.inCart === 0) return false
      if (q && !it.nameKey.includes(q)) return false
      return true
    })

    if (!grouped) {
      return [{ key: 'all', label: '', color: '', items: filtered }]
    }

    const map = new Map<string, Item[]>()
    for (const it of filtered) {
      const arr = map.get(it.category)
      if (arr) arr.push(it)
      else map.set(it.category, [it])
    }

    return [...map.entries()]
      .sort((a, b) => categoryOrder(a[0]) - categoryOrder(b[0]))
      .map(([key, group]) => {
        const cat = categoryOf(key)
        return {
          key,
          label: `${cat.emoji} ${cat.label}`,
          color: categoryColorVar(cat),
          items: group.sort((a, b) => a.order - b.order),
        }
      })
  }, [list, filter, query, grouped])

  const visibleCount = sections.reduce((acc, s) => acc + s.items.length, 0)

  function openNewItem() {
    setEditing(null)
    setEditorOpen(true)
  }

  function openItem(item: Item) {
    setEditing(item)
    setEditorOpen(true)
  }

  async function toggle(item: Item) {
    haptic()
    await setInCart(item.id, item.inCart === 0)
  }

  const loading = trip === undefined || items === undefined
  const budget = trip?.budget ?? null
  const remaining = budget != null ? budget - totals.cartTotal : null

  // Altura da barra fixa SEM a safe-area (o Screen e o FAB somam o env() por
  // conta própria). Total + a linha de orçamento, quando existe.
  const footerHeight = budget != null ? 78 : 44

  return (
    <>
      <TopBar
        title={trip?.name ?? 'Feira'}
        subtitle={
          trip ? `${dateLong(trip.date)}${trip.market ? ` · ${trip.market}` : ''}` : undefined
        }
        onBack={() => goBack(routes.home())}
        right={
          <>
            <button
              type="button"
              onClick={() => setDuplicateOpen(true)}
              aria-label="Duplicar esta feira"
              className="text-accent press grid h-10 w-10 place-items-center rounded-full"
            >
              <IconCopy width={21} height={21} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Ajustes da feira"
              className="text-accent press grid h-10 w-10 place-items-center rounded-full"
            >
              <IconSettings width={21} height={21} />
            </button>
          </>
        }
      />

      <Screen padBottom={footerHeight + 24}>
        {loading && <div className="text-muted py-20 text-center text-[14px]">Carregando…</div>}

        {!loading && list.length === 0 && (
          <EmptyState
            icon={<IconBasket width={28} height={28} />}
            title="Lista vazia"
            description="Adicione o que precisa comprar. No mercado, é só tocar no item para lançar o preço."
            action={
              <Button
                variant="primary"
                size="lg"
                onClick={openNewItem}
                icon={<IconPlus width={18} height={18} />}
              >
                Adicionar item
              </Button>
            }
          />
        )}

        {!loading && list.length > 0 && (
          <>
            {/* Busca */}
            <div className="relative mb-3">
              <IconSearch
                className="text-muted pointer-events-none absolute top-1/2 left-4 -translate-y-1/2"
                width={18}
                height={18}
              />
              <TextInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar na lista…"
                className="pl-11"
                type="search"
                enterKeyHint="search"
                autoCapitalize="none"
                autoCorrect="off"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                  className="text-muted absolute top-1/2 right-2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full"
                >
                  <IconX width={18} height={18} />
                </button>
              )}
            </div>

            {/* Filtros */}
            <Segmented
              className="mb-2"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'pending', label: 'Faltam', badge: totals.pendingCount },
                { value: 'cart', label: 'No carrinho', badge: totals.cartCount },
                { value: 'all', label: 'Todos', badge: totals.itemCount },
              ]}
            />

            <div className="mb-3 flex justify-end px-1">
              <button
                type="button"
                onClick={() => setGrouped((g) => !g)}
                className="text-muted press rounded-full px-2 py-1 text-[12px] font-medium"
              >
                {grouped ? '✓ Agrupado por corredor' : 'Agrupar por corredor'}
              </button>
            </div>

            {visibleCount === 0 && (
              <p className="text-muted py-10 text-center text-[14px]">
                {query
                  ? 'Nada encontrado com esse nome.'
                  : filter === 'pending'
                    ? 'Tudo que estava na lista já foi pego. 🎉'
                    : 'Nenhum item no carrinho ainda.'}
              </p>
            )}

            {sections.map((section) => (
              <section key={section.key} className="mb-4">
                {section.label && (
                  <div className="mb-1.5 flex items-center gap-2 px-1">
                    <span
                      className="h-2.5 w-2.5 rounded-[3px]"
                      style={{ backgroundColor: section.color }}
                      aria-hidden
                    />
                    <h2 className="text-muted text-[12px] font-semibold tracking-wide uppercase">
                      {section.label}
                    </h2>
                    <span className="text-muted/70 tabular text-[12px]">
                      {section.items.length}
                    </span>
                  </div>
                )}

                <Card className="divide-line divide-y overflow-hidden">
                  {section.items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      lastPrice={catalogMap.get(item.nameKey)?.lastUnitPrice ?? null}
                      onToggle={() => toggle(item)}
                      onOpen={() => openItem(item)}
                    />
                  ))}
                </Card>
              </section>
            ))}
          </>
        )}
      </Screen>

      {/* Botão flutuante */}
      {!loading && list.length > 0 && (
        <button
          type="button"
          onClick={openNewItem}
          aria-label="Adicionar item"
          className="bg-accentbg text-accentfg press fixed right-4 z-20 grid h-14 w-14 place-items-center rounded-full shadow-xl"
          style={{ bottom: `calc(${footerHeight + 16}px + env(safe-area-inset-bottom, 0px))` }}
        >
          <IconPlus width={26} height={26} strokeWidth={2.4} />
        </button>
      )}

      {/* Barra inferior fixa — o total em tempo real */}
      {!loading && (
        <footer className="bg-surface border-line fixed inset-x-0 bottom-0 z-30 border-t">
          <div
            className="gutter-x mx-auto w-full max-w-[560px] pt-2"
            // A safe-area do iPhone (34px) já é espaço embaixo — somar padding
            // próprio por cima dela só rouba tela da lista.
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-ink tabular text-[25px] leading-none font-semibold">
                {brl(totals.cartTotal)}
              </p>
              <p className="text-muted tabular shrink-0 text-[13px]">
                <span className="text-ink font-semibold">
                  {totals.cartCount}/{totals.itemCount}
                </span>{' '}
                itens
              </p>
            </div>

            {budget != null && budget > 0 && (
              <>
                <ProgressBar value={totals.cartTotal} max={budget} className="mt-2" />
                <div className="mt-1 flex items-baseline justify-between gap-2 text-[11.5px]">
                  <span className="text-muted truncate">Meta {brl(budget)}</span>
                  <span
                    className="tabular shrink-0 font-semibold"
                    style={{ color: remaining! < 0 ? 'var(--c-danger)' : 'var(--c-accent)' }}
                  >
                    {remaining! < 0
                      ? `${brl(Math.abs(remaining!))} acima`
                      : `${brl(remaining!)} restam`}
                  </span>
                </div>
              </>
            )}
          </div>
        </footer>
      )}

      <ItemEditorSheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        tripId={tripId}
        item={editing}
        catalog={catalog}
        allTrips={all?.trips ?? []}
        allItems={all?.items ?? []}
      />

      {trip && (
        <TripSettingsSheet
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          trip={trip}
          itemCount={totals.itemCount}
          onDeleted={() => navigate(routes.home(), { replace: true })}
          onUnchecked={() => toast('Todos os itens voltaram para "faltam pegar".', 'success')}
        />
      )}

      <NewTripSheet
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        trips={all?.trips ?? []}
        onCreated={(id) => navigate(routes.trip(id))}
      />
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Linha de item
 * ------------------------------------------------------------------ */

function ItemRow({
  item,
  lastPrice,
  onToggle,
  onOpen,
}: {
  item: Item
  lastPrice: number | null
  onToggle: () => void
  onOpen: () => void
}) {
  const inCart = item.inCart === 1
  const priced = hasPrice(item)
  const unitPrice = itemUnitPrice(item)

  return (
    <div className="flex items-stretch">
      {/* alvo de toque generoso só para marcar/desmarcar */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={inCart ? `Tirar ${item.name} do carrinho` : `Marcar ${item.name} como pego`}
        aria-pressed={inCart}
        className="press grid w-14 shrink-0 place-items-center"
      >
        <CheckCircle checked={inCart} />
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 py-3 pr-4 text-left">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p
              className={`truncate text-[16px] ${
                inCart ? 'text-muted line-through' : 'text-ink font-medium'
              }`}
            >
              {item.name}
            </p>
            <p className="text-muted mt-0.5 truncate text-[12.5px]">
              {fmtQty(item.qty)} {item.unit}
              {priced && unitPrice != null && ` · ${brl(unitPrice)}/${item.unit}`}
              {!priced && lastPrice != null && ` · última: ${brl(lastPrice)}/${item.unit}`}
            </p>
          </div>

          <div className="shrink-0 pt-0.5 text-right">
            {priced ? (
              <span
                className={`tabular text-[16px] font-semibold ${inCart ? 'text-ink' : 'text-muted'}`}
              >
                {brl(itemTotal(item))}
              </span>
            ) : (
              <span className="text-accent text-[13px] font-medium">lançar preço</span>
            )}
          </div>
        </div>
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Ajustes da feira
 * ------------------------------------------------------------------ */

function TripSettingsSheet({
  open,
  onClose,
  trip,
  itemCount,
  onDeleted,
  onUnchecked,
}: {
  open: boolean
  onClose: () => void
  trip: NonNullable<ReturnType<typeof useTrip>>
  itemCount: number
  onDeleted: () => void
  onUnchecked: () => void
}) {
  const confirm = useConfirm()
  const toast = useToast()

  const [name, setName] = useState(trip.name)
  const [date, setDate] = useState(trip.date)
  const [market, setMarket] = useState(trip.market ?? '')
  const [budget, setBudget] = useState(money(trip.budget))

  useEffect(() => {
    if (!open) return
    setName(trip.name)
    setDate(trip.date)
    setMarket(trip.market ?? '')
    setBudget(money(trip.budget))
  }, [open, trip])

  async function save() {
    await updateTrip(trip.id, {
      name: name.trim() || trip.name,
      date,
      market: market.trim() || null,
      budget: parseDecimal(budget),
    })
    toast('Feira atualizada.', 'success')
    onClose()
  }

  async function handleUncheck() {
    const ok = await confirm({
      title: 'Desmarcar todos os itens?',
      message: 'A lista continua igual, mas tudo volta para "faltam pegar".',
      confirmLabel: 'Desmarcar tudo',
    })
    if (!ok) return
    await uncheckAll(trip.id)
    onUnchecked()
    onClose()
  }

  async function handleDelete() {
    const ok = await confirm({
      title: `Excluir "${trip.name}"?`,
      message: `A feira e seus ${itemCount} itens somem para sempre. Isso não dá para desfazer.`,
      confirmLabel: 'Excluir feira',
      destructive: true,
    })
    if (!ok) return
    await deleteTrip(trip.id)
    onClose()
    onDeleted()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Ajustes da feira"
      footer={
        <Button variant="primary" size="lg" full onClick={save}>
          Salvar
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nome">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="sentences" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Orçamento" hint="deixe vazio para não usar">
            <DecimalInput
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="R$ 0,00"
            />
          </Field>
        </div>

        <Field label="Mercado" hint="opcional">
          <TextInput
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            placeholder="Atacadão, Assaí…"
            autoCapitalize="words"
          />
        </Field>

        <div className="border-line space-y-2 border-t pt-4">
          <Button variant="secondary" size="lg" full onClick={handleUncheck}>
            Desmarcar todos os itens
          </Button>
          <Button
            variant="danger"
            size="lg"
            full
            onClick={handleDelete}
            icon={<IconTrash width={18} height={18} />}
          >
            Excluir feira
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
