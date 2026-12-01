# Feira 🧺

App pessoal de controle de compras de supermercado. PWA instalável, feito para
iPhone 13 / Safari, **100% offline**: nada vai para servidor nenhum, tudo mora no
IndexedDB do próprio aparelho.

---

## Rodando na sua máquina

```bash
npm install
npm run dev
```

Abre em `http://localhost:5173`. Como o Vite sobe com `--host`, o terminal também
mostra um endereço de rede (algo como `http://192.168.0.10:5173`) — **é por esse
que você abre no iPhone**, com o celular no mesmo Wi-Fi do computador.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm run build` | Gera o site estático em `dist/` |
| `npm run preview` | Serve o `dist/` para testar a build de produção |
| `npm run typecheck` | Só a checagem de tipos |
| `npm run icons` | Regenera os PNGs do ícone e a splash screen |

> O service worker só é registrado na build de produção. Para testar o modo
> offline de verdade, use `npm run build && npm run preview`.

---

## Publicando de graça

O app é um site estático — qualquer hospedagem serve. Em todas as opções abaixo
o resultado é um endereço `https://`, que é **requisito** para o iOS aceitar
instalar na tela de início.

### Opção 1 — Vercel (a mais rápida)

1. Suba a pasta para um repositório no GitHub.
2. Entre em [vercel.com](https://vercel.com) com a conta do GitHub.
3. **Add New → Project** e escolha o repositório.
4. A Vercel detecta o Vite sozinha. Confirme:
   - Framework: `Vite`
   - Build command: `npm run build`
   - Output directory: `dist`
5. **Deploy**. Em ~1 minuto você tem `https://seu-projeto.vercel.app`.

Cada `git push` republica automaticamente.

**Sem GitHub?** Dá para subir direto do terminal:

```bash
npm i -g vercel
npm run build
vercel deploy --prod dist
```

### Opção 2 — Netlify (arrastar e soltar, sem Git)

```bash
npm run build
```

Abra [app.netlify.com/drop](https://app.netlify.com/drop) e **arraste a pasta
`dist`** para a página. Pronto — sai um endereço `https://...netlify.app` na hora.

### Opção 3 — GitHub Pages

O projeto já usa caminhos relativos (`base: './'` no `vite.config.ts`), então
funciona em subpasta sem ajuste nenhum:

```bash
npm run build
npx gh-pages -d dist
```

Depois ative Pages em **Settings → Pages → Branch: `gh-pages`**.

### Opção 4 — só na rede de casa

Se não quiser publicar nada, `npm run dev` + o endereço de rede já funciona
dentro do Wi-Fi. A ressalva é que o iOS **não instala PWA via `http://`**: sem
HTTPS o app abre no Safari normal, mas sem tela cheia e sem service worker.

---

## Instalando no celular

O passo a passo das duas plataformas também está dentro do app, em
**Ajustes → Instalar na tela de início**.

### iPhone

1. Abra o endereço **no Safari** (precisa ser o Safari — Chrome no iOS não tem
   "Adicionar à Tela de Início").
2. Toque no botão **Compartilhar** (o quadrado com a seta para cima, na barra de
   baixo).
3. Role a lista e escolha **"Adicionar à Tela de Início"**.
4. Confirme em **Adicionar**.

### Android

No Chrome, Edge ou Samsung Internet o navegador reconhece o app como instalável e
aparece um botão **"Instalar aplicativo"** direto em **Ajustes** — um toque e
pronto, sem passar pelo menu.

Se o botão não aparecer (acontece quando o navegador já perguntou antes, ou em
navegadores que não suportam):

1. Toque no menu **⋮** no canto superior direito.
2. Escolha **"Instalar aplicativo"** (ou "Adicionar à tela inicial").
3. Confirme em **Instalar**.

O ícone da cesta aparece junto com os outros apps. Abrindo por ele, o app roda em
tela cheia, sem a barra do navegador, respeitando o notch e a barra inferior — e
funciona sem internet.

> ⚠️ **Apagar o ícone apaga os dados.** O iOS trata o armazenamento do PWA como
> parte do app. Exporte um backup (Ajustes → Exportar backup) de vez em quando e
> guarde no iCloud Drive. É também assim que você leva os dados para um celular novo.

---

## O que tem dentro

### Telas

- **Feiras** — histórico agrupado por mês, com o total de cada mês somado
  automaticamente. Dá para ter várias feiras no mesmo mês ("Feira do mês 05/12",
  "Reposição 20/12"). Cada card mostra o gasto, o progresso do orçamento e quantos
  itens já foram pegos.
- **Feira (lista)** — o fluxo no mercado: busca, filtro `Faltam / No carrinho /
  Todos`, agrupamento por corredor e a **barra inferior fixa** com o total em
  tempo real, a contagem `14/22 itens` e quanto falta para estourar o orçamento.
- **Evolução** — gasto mês a mês, variação percentual contra o mês anterior,
  distribuição por categoria em rosca, itens que mais pesaram e o **histórico de
  preço por item**.
- **Ajustes** — tema, backup JSON, dados de exemplo, instruções de instalação.

### Detalhes que importam no corredor do mercado

- **Preço unitário ou total.** No hortifrúti e no açougue você raramente sabe o
  preço por quilo na hora — sabe quanto deu na balança. O editor alterna entre os
  dois e calcula o outro sozinho.
- **Preencher o preço já joga o item no carrinho.** Um toque a menos.
- **"Da última vez: R$ 27,94/un em Nov/26 · +5,2%"** aparece enquanto você digita
  o preço. É a diferença entre achar que está caro e saber.
- **Teclado numérico automático** (`inputmode="decimal"`) e aceita vírgula.
- **Nenhum zoom acidental**: todos os campos têm `font-size: 16px`, que é o limite
  abaixo do qual o Safari dá zoom sozinho ao focar um input.
- **Categoria adivinhada pelo nome** — digitou "linguiça", vai para Açougue.
- **Alvos de toque grandes**, pensados para uma mão só com carrinho na outra.
- **Teclado não cobre a folha**: no iOS o teclado encolhe o *visual viewport* mas
  não o layout viewport, então um rodapé `fixed` some atrás dele. As folhas se
  reposicionam pela altura real do teclado (`visualViewport`).

### Dados de exemplo

Na primeira abertura o app cria **7 meses de feiras fictícias** com preços
realistas e uma inflação de ~1,5% ao mês, só para você já ver os gráficos
funcionando. Em **Ajustes → Limpar dados de exemplo** eles somem e o que você
criou fica. O botão vira "Recriar dados de exemplo" caso queira de volta.

---

## Como foi feito

| Peça | Escolha | Por quê |
|---|---|---|
| Framework | React 18 + TypeScript + Vite | build instantânea, bundle pequeno |
| Estilo | Tailwind CSS v4 | tokens em CSS vars, tema claro/escuro num lugar só |
| Dados | Dexie (IndexedDB) | offline de verdade, sem limite de 5 MB do localStorage |
| Gráficos | Recharts, carregado sob demanda | 163 kB que não atrasam a abertura |
| Rotas | roteador próprio por hash, ~50 linhas | sem 404 em refresh, funciona em subpasta |
| Ícones | gerados por script (`scripts/generate-icons.mjs`) | PNG escrito na mão com `zlib`, sem dependência de imagem |

Peso da abertura: **~60 kB gzip** de JS + 6 kB de CSS. O Recharts só é baixado
quando você entra em Evolução ou abre o histórico de um item.

### As cores dos gráficos

A paleta categórica foi validada automaticamente nos dois temas (banda de
luminosidade, piso de croma, separação para daltonismo e contraste contra o fundo
real do app). Cada categoria tem um **slot de cor fixo** — a cor segue a
categoria, nunca o ranking, então mudar de mês não repinta nada.

No tema claro, quatro dessas cores ficam abaixo de 3:1 de contraste contra o
branco. Por isso a legenda da rosca mostra **sempre o nome e o valor** ao lado do
quadradinho de cor, e o gráfico de barras tem o botão "Ver tabela": a cor nunca
carrega a informação sozinha.

### Estrutura

```
src/
  db/
    db.ts          modelo + todas as escritas no banco
    queries.ts     agregações puras + hooks reativos (useLiveQuery)
    seed.ts        gerador determinístico dos dados de exemplo
    backup.ts      exportar / validar / importar JSON
  lib/
    format.ts      R$, datas, parser de número brasileiro
    categories.ts  as 8 categorias + palpite pelo nome
    slices.ts      preparo das fatias da rosca
    router.ts      roteador por hash
    theme.tsx      claro / escuro / sistema
  components/      Sheet, editor de item, gráficos, controles
  pages/           Home, Feira, Evolução, Ajustes
public/
  sw.js            service worker (offline)
  manifest.webmanifest
  icons/           gerados por npm run icons
```

---

## Backup

**Exportar** gera um `feira-backup-AAAA-MM-DD.json`. No iPhone ele vai pelo share
sheet — escolha "Salvar em Arquivos" e guarde no iCloud Drive.

**Importar** aceita dois modos:

- **Mesclar** — junta com o que já existe (itens com o mesmo id são atualizados).
- **Substituir tudo** — apaga o que está no app e coloca o backup no lugar.

O arquivo é validado antes de encostar no banco: backup de versão futura é
recusado, item órfão é descartado, campo inválido vira `null`. Um JSON corrompido
não derruba seus dados.
