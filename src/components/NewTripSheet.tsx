import { useEffect, useMemo, useState } from 'react'
import { Sheet } from './Sheet'
import { Button, DecimalInput, Field, Segmented, TextInput, useToast } from './ui'
import { createTrip, duplicateTrip, updateTrip, type Trip } from '../db/db'
import { currentMonthKey, dayMonth, monthKeyOf, parseDecimal, todayISO } from '../lib/format'

const NAME_CHIPS = ['Feira do mês', 'Reposição', 'Compra extra', 'Hortifrúti']

export function NewTripSheet({
  open,
  onClose,
  trips,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  trips: Trip[]
  onCreated: (id: string) => void
}) {
  const toast = useToast()

  const suggestedName = useMemo(() => {
    const thisMonth = trips.filter((t) => t.monthKey === currentMonthKey())
    return thisMonth.length === 0 ? 'Feira do mês' : 'Reposição'
  }, [trips])

  const [mode, setMode] = useState<'blank' | 'duplicate'>('blank')
  const [name, setName] = useState(suggestedName)
  const [date, setDate] = useState(todayISO())
  const [market, setMarket] = useState('')
  const [budget, setBudget] = useState('')
  const [sourceId, setSourceId] = useState(trips[0]?.id ?? '')
  const [keepPrices, setKeepPrices] = useState(false)
  const [saving, setSaving] = useState(false)

  // Reabrir a folha recomeça do zero, sem resquício da vez anterior.
  useEffect(() => {
    if (!open) return
    setMode('blank')
    setName(suggestedName)
    setDate(todayISO())
    setMarket('')
    setBudget('')
    setSourceId(trips[0]?.id ?? '')
    setKeepPrices(false)
    setSaving(false)
  }, [open, suggestedName, trips])

  const source = trips.find((t) => t.id === sourceId)

  async function handleCreate() {
    if (saving) return
    setSaving(true)
    try {
      const budgetValue = parseDecimal(budget)
      let id: string

      if (mode === 'duplicate' && source) {
        id = await duplicateTrip(source.id, {
          name: name.trim() || source.name,
          date,
          keepPrices,
          keepBudget: false,
        })
        if (budgetValue != null) await updateTrip(id, { budget: budgetValue })
      } else {
        id = await createTrip({
          name: name.trim() || 'Feira',
          date,
          market: market.trim() || null,
          budget: budgetValue,
        })
      }

      onCreated(id)
      onClose()
    } catch (err) {
      console.error(err)
      toast('Não consegui criar a feira.', 'error')
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Nova feira"
      subtitle={monthKeyOf(date) === currentMonthKey() ? 'Neste mês' : 'Em outro mês'}
      footer={
        <Button variant="primary" size="lg" full onClick={handleCreate} disabled={saving}>
          {mode === 'duplicate' && source ? 'Duplicar e criar' : 'Criar feira'}
        </Button>
      }
    >
      <div className="space-y-4">
        {trips.length > 0 && (
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'blank', label: 'Lista vazia' },
              { value: 'duplicate', label: 'Duplicar anterior' },
            ]}
          />
        )}

        <Field label="Nome">
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Feira do mês"
            autoCapitalize="sentences"
            enterKeyHint="done"
          />
          <div className="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
            {NAME_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setName(chip)}
                className={`press shrink-0 rounded-full border px-3 py-1.5 text-[13px] ${
                  name === chip
                    ? 'border-accent bg-accentsoft text-accent font-medium'
                    : 'border-line text-muted'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Orçamento" hint="opcional">
            <DecimalInput
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="R$ 0,00"
            />
          </Field>
        </div>

        {mode === 'blank' && (
          <Field label="Mercado" hint="opcional">
            <TextInput
              value={market}
              onChange={(e) => setMarket(e.target.value)}
              placeholder="Atacadão, Assaí…"
              autoCapitalize="words"
            />
          </Field>
        )}

        {mode === 'duplicate' && trips.length > 0 && (
          <div className="space-y-3">
            <Field label="Copiar a lista de">
              <div className="border-line bg-surface2 max-h-[190px] overflow-y-auto rounded-2xl border">
                {trips.slice(0, 12).map((t) => {
                  const active = t.id === sourceId
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSourceId(t.id)}
                      className={`border-line flex w-full items-center gap-3 border-b px-4 py-3 text-left last:border-b-0 ${
                        active ? 'bg-accentsoft' : ''
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                          active ? 'border-accent' : 'border-line-strong'
                        }`}
                      >
                        {active && <span className="bg-accent h-2.5 w-2.5 rounded-full" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-ink block truncate text-[15px] font-medium">
                          {t.name}
                        </span>
                        <span className="text-muted block text-[12px]">{dayMonth(t.date)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </Field>

            <label className="border-line bg-surface2 flex items-center gap-3 rounded-2xl border px-4 py-3">
              <input
                type="checkbox"
                checked={keepPrices}
                onChange={(e) => setKeepPrices(e.target.checked)}
                className="accent-accentbg h-5 w-5"
              />
              <span className="min-w-0 flex-1">
                <span className="text-ink block text-[15px]">Manter os preços como referência</span>
                <span className="text-muted block text-[12px]">
                  {keepPrices
                    ? 'Os valores vêm preenchidos — é só ajustar o que mudou.'
                    : 'A lista vem com os preços zerados (recomendado).'}
                </span>
              </span>
            </label>
          </div>
        )}
      </div>
    </Sheet>
  )
}
