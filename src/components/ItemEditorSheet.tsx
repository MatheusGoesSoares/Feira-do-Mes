import { useEffect, useMemo, useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { Button, DecimalInput, Field, Segmented, TextInput, haptic, useConfirm, useToast } from './ui'
import { PriceChart } from './LazyCharts'
import { Delta } from './Delta'
import { IconHistory, IconMinus, IconPlus, IconTrash } from './icons'
import {
  addItem,
  deleteItem,
  updateItem,
  type Item,
  type PriceMode,
  type Trip,
} from '../db/db'
import { priceHistory, variation, type Suggestion } from '../db/queries'
import { CATEGORIES, UNITS, guessCategory, type CategoryId, type Unit } from '../lib/categories'
import { brl, monthShortYear, money, nameKeyOf, parseDecimal, qty as fmtQty } from '../lib/format'

/** Passo do contador de quantidade, por unidade. */
const STEP: Record<string, number> = { kg: 0.1, L: 0.5, g: 50, ml: 100 }
const stepFor = (unit: string) => STEP[unit] ?? 1

export interface ItemEditorProps {
  open: boolean
  onClose: () => void
  tripId: string
  /** `null` = criar um item novo */
  item: Item | null
  catalog: Suggestion[]
  allTrips: Trip[]
  allItems: Item[]
}

export function ItemEditorSheet({
  open,
  onClose,
  tripId,
  item,
  catalog,
  allTrips,
  allItems,
}: ItemEditorProps) {
  const toast = useToast()
  const confirm = useConfirm()
  const nameRef = useRef<HTMLInputElement>(null)

  const isNew = item === null

  const [name, setName] = useState('')
  const [category, setCategory] = useState<CategoryId>('mercearia')
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState<Unit>('un')
  const [priceMode, setPriceMode] = useState<PriceMode>('unit')
  const [price, setPrice] = useState('')
  const [inCart, setInCart] = useState(false)
  const [inCartTouched, setInCartTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  /* Carrega o estado ao abrir */
  useEffect(() => {
    if (!open) return
    setCategoryTouched(false)
    setInCartTouched(false)
    setSaving(false)
    setShowHistory(false)

    if (item) {
      setName(item.name)
      setCategory(item.category)
      setQuantity(fmtQty(item.qty))
      setUnit(item.unit)
      setPriceMode(item.priceMode)
      setPrice(money(item.priceMode === 'total' ? item.totalPrice : item.unitPrice))
      setInCart(item.inCart === 1)
    } else {
      setName('')
      setCategory('mercearia')
      setQuantity('1')
      setUnit('un')
      setPriceMode('unit')
      setPrice('')
      setInCart(false)
      // Foco no nome só ao criar — ao editar, o teclado atrapalharia.
      setTimeout(() => nameRef.current?.focus(), 80)
    }
  }, [open, item])

  /* Enquanto o usuário não escolher a categoria na mão, o app vai palpitando. */
  useEffect(() => {
    if (!open || categoryTouched || !isNew) return
    if (name.trim().length >= 3) setCategory(guessCategory(name))
  }, [name, open, categoryTouched, isNew])

  const qtyValue = parseDecimal(quantity) ?? 0
  const priceValue = parseDecimal(price)
  const lineTotal =
    priceValue == null ? 0 : priceMode === 'total' ? priceValue : priceValue * qtyValue
  const unitValue =
    priceValue == null ? null : priceMode === 'total' ? (qtyValue > 0 ? priceValue / qtyValue : priceValue) : priceValue

  /* Preço em feiras anteriores (ignora a feira atual) */
  const history = useMemo(() => {
    const key = nameKeyOf(name)
    if (!key) return []
    return priceHistory(allTrips, allItems, key).filter((p) => p.tripId !== tripId)
  }, [name, allTrips, allItems, tripId])

  const last = history[0]
  const vsLast = last && unitValue != null ? variation(unitValue, last.unitPrice) : null

  /* Sugestões do catálogo, só ao criar */
  const suggestions = useMemo(() => {
    if (!isNew) return []
    const q = nameKeyOf(name)
    const pool = q ? catalog.filter((c) => c.nameKey.includes(q)) : catalog
    return pool.slice(0, 6)
  }, [catalog, name, isNew])

  function applySuggestion(s: Suggestion) {
    setName(s.name)
    setCategory(s.category)
    setCategoryTouched(true)
    setUnit(s.unit as Unit)
    if (s.lastUnitPrice != null && !price) {
      setPriceMode('unit')
      setPrice(money(s.lastUnitPrice))
    }
    haptic()
  }

  function bumpQty(delta: number) {
    const step = stepFor(unit)
    const next = Math.max(0, Math.round((qtyValue + delta * step) * 1000) / 1000)
    setQuantity(fmtQty(next))
    haptic()
  }

  async function handleSave() {
    const trimmed = name.trim()
    if (!trimmed) {
      toast('Dê um nome ao item.', 'error')
      nameRef.current?.focus()
      return
    }
    if (saving) return
    setSaving(true)

    // Preencheu o preço? Então o item foi pro carrinho — a menos que o usuário diga o contrário.
    const shouldCart = inCartTouched ? inCart : priceValue != null ? true : inCart

    const payload = {
      name: trimmed,
      category,
      qty: qtyValue || 1,
      unit,
      priceMode,
      unitPrice: priceMode === 'unit' ? priceValue : null,
      totalPrice: priceMode === 'total' ? priceValue : null,
    }

    try {
      if (item) {
        await updateItem(item.id, { ...payload, inCart: shouldCart ? 1 : 0 })
      } else {
        await addItem(tripId, { ...payload, inCart: shouldCart })
      }
      haptic()
      onClose()
    } catch (err) {
      console.error(err)
      toast('Não consegui salvar o item.', 'error')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!item) return
    const ok = await confirm({
      title: `Excluir "${item.name}"?`,
      message: 'O item sai desta feira. O histórico das outras feiras continua intacto.',
      confirmLabel: 'Excluir',
      destructive: true,
    })
    if (!ok) return
    await deleteItem(item.id)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? 'Novo item' : name || 'Item'}
      subtitle={isNew ? 'Entra direto na lista desta feira' : undefined}
      headerAction={
        item ? (
          <button
            type="button"
            onClick={handleDelete}
            aria-label="Excluir item"
            className="text-danger press grid h-9 w-9 place-items-center rounded-full"
          >
            <IconTrash width={19} height={19} />
          </button>
        ) : undefined
      }
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-muted text-[11px] font-medium tracking-wide uppercase">
              Total do item
            </p>
            <p className="text-ink tabular text-[22px] leading-tight font-semibold">
              {brl(lineTotal)}
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={handleSave} disabled={saving}>
            {isNew ? 'Adicionar' : 'Salvar'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Item">
          <TextInput
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Arroz, banana, detergente…"
            autoCapitalize="sentences"
            autoComplete="off"
            enterKeyHint="done"
          />
        </Field>

        {isNew && suggestions.length > 0 && (
          <div className="border-line bg-surface2 overflow-hidden rounded-2xl border">
            {suggestions.map((s) => (
              <button
                key={s.nameKey}
                type="button"
                onClick={() => applySuggestion(s)}
                className="border-line flex w-full items-center gap-3 border-b px-4 py-2.5 text-left last:border-b-0"
              >
                <span className="text-ink min-w-0 flex-1 truncate text-[15px]">{s.name}</span>
                {s.lastUnitPrice != null && (
                  <span className="text-muted tabular shrink-0 text-[13px]">
                    {brl(s.lastUnitPrice)}/{s.unit}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Quantidade */}
        <div>
          <span className="text-muted mb-1.5 block text-[13px] font-medium">Quantidade</span>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => bumpQty(-1)}
              aria-label="Diminuir"
              className="bg-surface2 border-line text-ink press grid h-13 min-h-[52px] w-13 min-w-[52px] place-items-center rounded-2xl border"
            >
              <IconMinus width={20} height={20} strokeWidth={2.4} />
            </button>

            <DecimalInput
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 text-center text-[18px] font-semibold"
              aria-label="Quantidade"
            />

            <button
              type="button"
              onClick={() => bumpQty(1)}
              aria-label="Aumentar"
              className="bg-surface2 border-line text-ink press grid h-13 min-h-[52px] w-13 min-w-[52px] place-items-center rounded-2xl border"
            >
              <IconPlus width={20} height={20} strokeWidth={2.4} />
            </button>

            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
              aria-label="Unidade"
              className="bg-surface2 border-line text-ink h-13 min-h-[52px] rounded-2xl border px-3 text-[15px] font-medium"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Preço */}
        <div>
          <Segmented
            value={priceMode}
            onChange={(m) => setPriceMode(m)}
            options={[
              { value: 'unit', label: `Valor por ${unit}` },
              { value: 'total', label: 'Valor total' },
            ]}
          />
          <div className="mt-2">
            <DecimalInput
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              placeholder="0,00"
              className="h-15 min-h-[60px] text-[22px] font-semibold"
              aria-label={priceMode === 'unit' ? `Valor por ${unit}` : 'Valor total do item'}
            />
          </div>

          {priceMode === 'total' && qtyValue > 0 && priceValue != null && (
            <p className="text-muted mt-2 px-1 text-[12px]">
              Sai a <span className="text-ink font-medium">{brl(priceValue / qtyValue)}</span> por{' '}
              {unit}.
            </p>
          )}
        </div>

        {/* Histórico de preço */}
        {last && (
          <div className="border-line bg-surface2 rounded-2xl border px-4 py-3">
            <div className="flex items-center gap-2">
              <IconHistory className="text-muted shrink-0" width={16} height={16} />
              <p className="text-muted min-w-0 flex-1 text-[13px]">
                Da última vez:{' '}
                <span className="text-ink font-semibold">
                  {brl(last.unitPrice)}/{last.unit}
                </span>{' '}
                em {monthShortYear(last.monthKey)}
              </p>
            </div>

            {vsLast != null && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <Delta value={vsLast} suffix="vs. a última feira" size="sm" />
                {history.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="text-accent shrink-0 text-[12px] font-medium"
                  >
                    {showHistory ? 'Ocultar' : 'Ver evolução'}
                  </button>
                )}
              </div>
            )}

            {vsLast == null && history.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="text-accent mt-2 text-[12px] font-medium"
              >
                {showHistory ? 'Ocultar evolução' : 'Ver evolução do preço'}
              </button>
            )}

            {showHistory && (
              <div className="mt-2">
                <PriceChart points={history} />
              </div>
            )}
          </div>
        )}

        {/* Categoria */}
        <div>
          <span className="text-muted mb-1.5 block text-[13px] font-medium">Categoria</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const active = c.id === category
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id)
                    setCategoryTouched(true)
                  }}
                  className={`press rounded-full border px-3 py-2 text-[13px] ${
                    active
                      ? 'border-accent bg-accentsoft text-accent font-semibold'
                      : 'border-line text-muted'
                  }`}
                >
                  <span aria-hidden>{c.emoji}</span> {c.short}
                </button>
              )
            })}
          </div>
        </div>

        {/* No carrinho */}
        <label className="border-line bg-surface2 flex items-center gap-3 rounded-2xl border px-4 py-3">
          <input
            type="checkbox"
            checked={inCartTouched ? inCart : priceValue != null ? true : inCart}
            onChange={(e) => {
              setInCart(e.target.checked)
              setInCartTouched(true)
            }}
            className="accent-accentbg h-5 w-5"
          />
          <span className="min-w-0 flex-1">
            <span className="text-ink block text-[15px]">Já está no carrinho</span>
            <span className="text-muted block text-[12px]">
              Preencher o preço já marca automaticamente.
            </span>
          </span>
        </label>
      </div>
    </Sheet>
  )
}
