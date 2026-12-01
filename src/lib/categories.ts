/**
 * Categorias = corredores do mercado.
 *
 * São 8 categorias "reais" + "Outros". Oito é o teto da paleta categórica
 * validada (ver README): cada categoria tem um slot de cor fixo, então a cor
 * segue a categoria e nunca o ranking — filtrar um mês não repinta as outras.
 * "Outros" fica em cinza neutro, fora da paleta de séries.
 */

export type CategoryId =
  | 'hortifruti'
  | 'acougue'
  | 'frios'
  | 'padaria'
  | 'mercearia'
  | 'congelados'
  | 'bebidas'
  | 'limpeza'
  | 'outros'

export interface Category {
  id: CategoryId
  label: string
  short: string
  emoji: string
  /** slot da paleta de séries (1..8) — `null` usa o cinza neutro */
  slot: number | null
}

/** A ordem é a ordem do corredor, e também a ordem validada da paleta. */
export const CATEGORIES: Category[] = [
  { id: 'hortifruti', label: 'Hortifrúti', short: 'Hortifrúti', emoji: '🥬', slot: 1 },
  { id: 'acougue', label: 'Açougue & Peixaria', short: 'Açougue', emoji: '🥩', slot: 2 },
  { id: 'frios', label: 'Frios & Laticínios', short: 'Frios', emoji: '🧀', slot: 3 },
  { id: 'padaria', label: 'Padaria', short: 'Padaria', emoji: '🥖', slot: 4 },
  { id: 'mercearia', label: 'Mercearia', short: 'Mercearia', emoji: '🛒', slot: 5 },
  { id: 'congelados', label: 'Congelados', short: 'Congelados', emoji: '🧊', slot: 6 },
  { id: 'bebidas', label: 'Bebidas', short: 'Bebidas', emoji: '🧃', slot: 7 },
  { id: 'limpeza', label: 'Limpeza & Higiene', short: 'Limpeza', emoji: '🧽', slot: 8 },
  { id: 'outros', label: 'Outros', short: 'Outros', emoji: '📦', slot: null },
]

export const CATEGORY_BY_ID: Record<CategoryId, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, Category>

export const DEFAULT_CATEGORY: CategoryId = 'mercearia'

export function categoryOf(id: string | undefined | null): Category {
  return CATEGORY_BY_ID[(id as CategoryId) ?? 'outros'] ?? CATEGORY_BY_ID.outros
}

/** Posição no corredor — usada para ordenar a lista agrupada. */
export function categoryOrder(id: string): number {
  const i = CATEGORIES.findIndex((c) => c.id === id)
  return i === -1 ? CATEGORIES.length : i
}

/** Cor do slot, lida das CSS vars (acompanha o tema claro/escuro). */
export function categoryColorVar(cat: Category): string {
  return cat.slot ? `var(--c-s${cat.slot})` : 'var(--c-s-other)'
}

/* ------------------------------------------------------------------ *
 * Palpite de categoria pelo nome — poupa toques na hora de cadastrar
 * ------------------------------------------------------------------ */

const HINTS: Array<[CategoryId, string[]]> = [
  [
    'hortifruti',
    ['banana', 'maca', 'maçã', 'tomate', 'alface', 'cebola', 'batata', 'alho', 'cenoura',
     'limao', 'limão', 'laranja', 'mamao', 'mamão', 'abacate', 'manga', 'uva', 'melancia',
     'abobrinha', 'brocolis', 'brócolis', 'couve', 'pepino', 'pimentao', 'pimentão',
     'salsinha', 'cheiro verde', 'rucula', 'rúcula', 'beterraba', 'chuchu', 'mandioca',
     'morango', 'pera', 'kiwi', 'abacaxi', 'melao', 'melão', 'verdura', 'fruta', 'legume'],
  ],
  [
    'acougue',
    ['carne', 'patinho', 'alcatra', 'coxao', 'coxão', 'picanha', 'file', 'filé', 'frango',
     'peito de frango', 'coxa', 'sobrecoxa', 'linguica', 'linguiça', 'bacon', 'costela',
     'acem', 'acém', 'moida', 'moída', 'peixe', 'tilapia', 'tilápia', 'salmao', 'salmão',
     'camarao', 'camarão', 'carne seca', 'pernil', 'lombo'],
  ],
  [
    'frios',
    ['leite', 'queijo', 'mussarela', 'muçarela', 'presunto', 'iogurte', 'manteiga',
     'requeijao', 'requeijão', 'cream cheese', 'nata', 'creme de leite', 'ricota',
     'mortadela', 'salame', 'parmesao', 'parmesão', 'danone', 'coalhada'],
  ],
  [
    'padaria',
    ['pao', 'pão', 'baguete', 'bisnaguinha', 'bolo', 'croissant', 'rosca', 'torrada',
     'frances', 'francês', 'forma', 'fôrma', 'sonho', 'pao de queijo', 'pão de queijo'],
  ],
  [
    'mercearia',
    ['arroz', 'feijao', 'feijão', 'macarrao', 'macarrão', 'oleo', 'óleo', 'azeite',
     'acucar', 'açúcar', 'sal', 'cafe', 'café', 'farinha', 'molho', 'extrato', 'milho',
     'ervilha', 'atum', 'sardinha', 'biscoito', 'bolacha', 'achocolatado', 'nescau',
     'aveia', 'granola', 'cereal', 'vinagre', 'tempero', 'maionese', 'ketchup',
     'mostarda', 'leite condensado', 'fermento', 'chocolate', 'amendoim', 'lentilha',
     'grao de bico', 'grão de bico', 'azeitona', 'palmito', 'mel', 'geleia'],
  ],
  [
    'congelados',
    ['congelado', 'nugget', 'hamburguer', 'hambúrguer', 'pizza', 'sorvete', 'acai',
     'açaí', 'lasanha', 'empanado', 'polpa', 'gelo', 'batata frita'],
  ],
  [
    'bebidas',
    ['agua', 'água', 'refrigerante', 'coca', 'guarana', 'guaraná', 'suco', 'cerveja',
     'vinho', 'energetico', 'energético', 'cha', 'chá', 'isotonico', 'isotônico',
     'tonica', 'tônica', 'espumante', 'whisky', 'vodka', 'gin'],
  ],
  [
    'limpeza',
    ['detergente', 'sabao', 'sabão', 'amaciante', 'desinfetante', 'agua sanitaria',
     'água sanitária', 'candida', 'cândida', 'esponja', 'papel higienico',
     'papel higiênico', 'papel toalha', 'guardanapo', 'shampoo', 'xampu', 'condicionador',
     'sabonete', 'pasta de dente', 'creme dental', 'desodorante', 'absorvente',
     'fralda', 'alcool', 'álcool', 'limpador', 'lustra', 'saco de lixo', 'veja',
     'multiuso', 'luva', 'inseticida', 'escova de dente', 'fio dental', 'lenco',
     'lenço', 'algodao', 'algodão'],
  ],
]

/** Tenta adivinhar a categoria pelo nome digitado. Cai em Mercearia. */
export function guessCategory(name: string): CategoryId {
  const n = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
  if (!n) return DEFAULT_CATEGORY

  for (const [cat, words] of HINTS) {
    for (const w of words) {
      const wn = w
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
      if (n === wn || n.startsWith(wn + ' ') || n.includes(' ' + wn) || n.startsWith(wn)) {
        return cat
      }
    }
  }
  return DEFAULT_CATEGORY
}

/* ------------------------------------------------------------------ *
 * Unidades
 * ------------------------------------------------------------------ */

export const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz'] as const
export type Unit = (typeof UNITS)[number]
export const DEFAULT_UNIT: Unit = 'un'
