import { brl } from '../lib/format'
import type { DonutSlice } from '../lib/slices'

/**
 * Legenda do donut, com o valor sempre visível.
 *
 * Isso não é enfeite: na paleta clara, quatro das cores ficam abaixo de 3:1 de
 * contraste com o fundo branco. A regra é mostrar o rótulo junto — a cor nunca
 * carrega o significado sozinha. Esta lista é também a "tabela" do gráfico.
 */
export function DonutLegend({ slices, total }: { slices: DonutSlice[]; total: number }) {
  const ranked = [...slices].sort((a, b) => b.total - a.total)

  return (
    <ul className="mt-2 space-y-1">
      {ranked.map((s) => {
        const share = total > 0 ? (s.total / total) * 100 : 0
        return (
          <li key={s.category} className="flex items-center gap-2.5 py-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: s.color }}
              aria-hidden
            />
            <span className="text-ink min-w-0 flex-1 truncate text-[14px]">{s.label}</span>
            <span className="text-muted tabular shrink-0 text-[12px]">{share.toFixed(0)}%</span>
            <span className="text-ink tabular w-[78px] shrink-0 text-right text-[14px] font-medium">
              {brl(s.total)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
