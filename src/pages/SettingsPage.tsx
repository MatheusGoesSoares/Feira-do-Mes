import { useEffect, useRef, useState } from 'react'
import { Screen, TAB_BAR_HEIGHT, TopBar } from '../components/Screen'
import {
  Button,
  Card,
  SectionTitle,
  Segmented,
  useConfirm,
  useIsStandalone,
  useToast,
} from '../components/ui'
import { Sheet } from '../components/Sheet'
import {
  IconBasket,
  IconDownload,
  IconMoon,
  IconPhone,
  IconShare,
  IconSun,
  IconTrash,
  IconUpload,
} from '../components/icons'
import { useTheme, type ThemePref } from '../lib/theme'
import { detectPlatform, useInstallPrompt } from '../lib/install'
import {
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  readFileAsText,
  type BackupPayload,
  type ImportMode,
} from '../db/backup'
import { clearAllData, clearSampleData } from '../db/db'
import { seedSampleData } from '../db/seed'
import { useHasSampleData } from '../db/queries'

export default function SettingsPage() {
  const { pref, setPref } = useTheme()
  const toast = useToast()
  const confirm = useConfirm()
  const standalone = useIsStandalone()
  const hasSample = useHasSampleData()
  const { canInstall, install } = useInstallPrompt()

  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupPayload | null>(null)
  const [rawJson, setRawJson] = useState<string | null>(null)
  const [installOpen, setInstallOpen] = useState(false)
  const [storage, setStorage] = useState<string | null>(null)

  useEffect(() => {
    navigator.storage?.estimate?.().then((est) => {
      if (est.usage != null) setStorage(`${(est.usage / 1024).toFixed(0)} KB`)
    })
  }, [])

  /* --------------------------- Instalação -------------------------- */

  async function handleInstall() {
    const outcome = await install()
    if (outcome === 'accepted') toast('App instalado! Procure o ícone na tela inicial.', 'success')
    else if (outcome === 'unavailable') setInstallOpen(true)
  }

  /* ---------------------------- Backup ---------------------------- */

  async function handleExport() {
    try {
      const { result, json } = await exportBackup()
      if (result === 'shared') toast('Backup compartilhado.', 'success')
      else if (result === 'downloaded') toast('Backup salvo nos seus arquivos.', 'success')
      else if (result === 'copied') toast('Backup copiado para a área de transferência.', 'success')
      else setRawJson(json)
    } catch (err) {
      console.error(err)
      toast('Não consegui gerar o backup.', 'error')
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    try {
      const text = await readFileAsText(file)
      setPending(parseBackup(text))
    } catch (err) {
      toast(err instanceof BackupError ? err.message : 'Arquivo inválido.', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function runImport(mode: ImportMode) {
    if (!pending) return
    if (mode === 'replace') {
      const ok = await confirm({
        title: 'Substituir todos os dados?',
        message: 'Tudo que está no app agora será apagado e trocado pelo conteúdo do backup.',
        confirmLabel: 'Substituir tudo',
        destructive: true,
      })
      if (!ok) return
    }
    try {
      const res = await importBackup(pending, mode)
      setPending(null)
      toast(`${res.trips} feiras e ${res.items} itens importados.`, 'success')
    } catch (err) {
      console.error(err)
      toast('Falha ao importar o backup.', 'error')
    }
  }

  /* ----------------------------- Dados ----------------------------- */

  async function handleClearSample() {
    const ok = await confirm({
      title: 'Limpar dados de exemplo?',
      message: 'As feiras de demonstração somem. O que você criou continua aqui.',
      confirmLabel: 'Limpar exemplos',
      destructive: true,
    })
    if (!ok) return
    await clearSampleData()
    toast('Dados de exemplo removidos.', 'success')
  }

  async function handleRestoreSample() {
    await seedSampleData()
    toast('Dados de exemplo recriados.', 'success')
  }

  async function handleClearAll() {
    const ok = await confirm({
      title: 'Apagar tudo?',
      message:
        'Todas as feiras, itens e histórico de preços serão apagados deste aparelho. Exporte um backup antes se tiver dúvida.',
      confirmLabel: 'Apagar tudo',
      destructive: true,
    })
    if (!ok) return
    await clearAllData()
    toast('Tudo apagado.', 'success')
  }

  return (
    <>
      <TopBar title="Ajustes" />

      <Screen padBottom={TAB_BAR_HEIGHT + 24}>
        {/* Aparência */}
        <SectionTitle>Aparência</SectionTitle>
        <Card className="mb-5 px-4 py-4">
          <Segmented
            value={pref}
            onChange={(v) => setPref(v as ThemePref)}
            options={[
              { value: 'light', label: <span className="flex items-center gap-1.5"><IconSun width={15} height={15} /> Claro</span> },
              { value: 'dark', label: <span className="flex items-center gap-1.5"><IconMoon width={15} height={15} /> Escuro</span> },
              { value: 'system', label: 'Sistema' },
            ]}
          />
          <p className="text-muted mt-2.5 text-[12.5px] leading-relaxed">
            O modo claro tem contraste alto de propósito — é o que se lê embaixo da luz forte do
            mercado.
          </p>
        </Card>

        {/* Backup */}
        <SectionTitle>Backup</SectionTitle>
        <Card className="mb-5 px-4 py-4">
          <p className="text-muted mb-3 text-[13px] leading-relaxed">
            Seus dados ficam só neste aparelho, no armazenamento do navegador. Exporte um JSON de
            vez em quando — é o que salva a sua vida ao trocar de celular.
          </p>
          <div className="space-y-2">
            <Button
              variant="secondary"
              size="lg"
              full
              onClick={handleExport}
              icon={<IconDownload width={18} height={18} />}
            >
              Exportar backup (JSON)
            </Button>
            <Button
              variant="secondary"
              size="lg"
              full
              onClick={() => fileRef.current?.click()}
              icon={<IconUpload width={18} height={18} />}
            >
              Importar backup
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </Card>

        {/* Dados */}
        <SectionTitle>Dados</SectionTitle>
        <Card className="mb-5 px-4 py-4">
          <div className="space-y-2">
            {hasSample ? (
              <Button variant="secondary" size="lg" full onClick={handleClearSample}>
                Limpar dados de exemplo
              </Button>
            ) : (
              <Button variant="secondary" size="lg" full onClick={handleRestoreSample}>
                Recriar dados de exemplo
              </Button>
            )}
            <Button
              variant="danger"
              size="lg"
              full
              onClick={handleClearAll}
              icon={<IconTrash width={18} height={18} />}
            >
              Apagar tudo
            </Button>
          </div>
          {storage && (
            <p className="text-muted mt-3 text-[12px]">Ocupando {storage} neste aparelho.</p>
          )}
        </Card>

        {/* Instalação */}
        <SectionTitle>Aplicativo</SectionTitle>
        <Card className="mb-5 divide-line divide-y">
          {/* Android: o navegador deixa instalar com um toque só. */}
          {canInstall && !standalone && (
            <div className="px-4 py-4">
              <Button
                variant="primary"
                size="lg"
                full
                onClick={handleInstall}
                icon={<IconDownload width={18} height={18} />}
              >
                Instalar aplicativo
              </Button>
              <p className="text-muted mt-2 text-center text-[12.5px]">
                O app vai para a sua tela inicial e abre sem a barra do navegador.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setInstallOpen(true)}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
          >
            <IconPhone className="text-accent shrink-0" width={20} height={20} />
            <span className="min-w-0 flex-1">
              <span className="text-ink block text-[15px] font-medium">
                {canInstall ? 'Como instalar' : 'Instalar na tela de início'}
              </span>
              <span className="text-muted block text-[12.5px]">
                {standalone ? 'Já está instalado 🎉' : 'Passo a passo no iPhone e no Android'}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-3 px-4 py-3.5">
            <IconBasket className="text-muted shrink-0" width={20} height={20} />
            <span className="min-w-0 flex-1">
              <span className="text-ink block text-[15px]">Feira</span>
              <span className="text-muted block text-[12.5px]">
                versão 1.0 · funciona offline
              </span>
            </span>
          </div>
        </Card>
      </Screen>

      {/* Confirmação de importação */}
      <Sheet
        open={!!pending}
        onClose={() => setPending(null)}
        title="Importar backup"
        subtitle={
          pending
            ? `${pending.counts.trips} feiras · ${pending.counts.items} itens`
            : undefined
        }
      >
        <p className="text-muted text-[14px] leading-relaxed">
          Backup gerado em{' '}
          <span className="text-ink font-medium">
            {pending ? new Date(pending.exportedAt).toLocaleString('pt-BR') : ''}
          </span>
          .
        </p>
        <div className="mt-5 space-y-2">
          <Button variant="primary" size="lg" full onClick={() => runImport('merge')}>
            Mesclar com o que já existe
          </Button>
          <Button variant="danger" size="lg" full onClick={() => runImport('replace')}>
            Substituir tudo
          </Button>
          <Button variant="quiet" size="lg" full onClick={() => setPending(null)}>
            Cancelar
          </Button>
        </div>
      </Sheet>

      {/* Plano C do export: mostrar o JSON para copiar na mão */}
      <Sheet
        open={!!rawJson}
        onClose={() => setRawJson(null)}
        title="Copie seu backup"
        subtitle="Não consegui salvar o arquivo automaticamente"
      >
        <textarea
          readOnly
          value={rawJson ?? ''}
          onFocus={(e) => e.currentTarget.select()}
          className="bg-surface2 border-line text-ink h-64 w-full rounded-2xl border p-3 font-mono text-[12px]"
        />
      </Sheet>

      <InstallSheet
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        canInstall={canInstall}
        onInstall={handleInstall}
      />
    </>
  )
}

const IOS_STEPS = [
  'Abra este endereço no Safari (precisa ser o Safari — o Chrome do iPhone não tem essa opção).',
  'Toque no botão Compartilhar — o quadrado com a seta para cima, na barra de baixo.',
  'Role a lista e escolha "Adicionar à Tela de Início".',
  'Confirme em "Adicionar". O ícone da cesta aparece junto com os outros apps.',
  'Abra pelo ícone: ele roda em tela cheia, sem a barra do Safari, e funciona sem internet.',
]

const ANDROID_STEPS = [
  'Abra este endereço no Chrome (ou Edge / Samsung Internet).',
  'Toque no menu ⋮ no canto superior direito.',
  'Escolha "Instalar aplicativo" — ou "Adicionar à tela inicial", dependendo da versão.',
  'Confirme em "Instalar". O ícone aparece na gaveta de apps, como qualquer outro.',
]

function InstallSheet({
  open,
  onClose,
  canInstall,
  onInstall,
}: {
  open: boolean
  onClose: () => void
  canInstall: boolean
  onInstall: () => void
}) {
  const [tab, setTab] = useState<'ios' | 'android'>(() =>
    detectPlatform() === 'android' ? 'android' : 'ios'
  )

  const steps = tab === 'ios' ? IOS_STEPS : ANDROID_STEPS

  return (
    <Sheet open={open} onClose={onClose} title="Instalar o app" subtitle="Leva 20 segundos">
      <Segmented
        className="mb-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ios', label: 'iPhone' },
          { value: 'android', label: 'Android' },
        ]}
      />

      {/* No Android dá para pular o passo a passo inteiro. */}
      {tab === 'android' && canInstall && (
        <div className="mb-4">
          <Button
            variant="primary"
            size="lg"
            full
            onClick={onInstall}
            icon={<IconDownload width={18} height={18} />}
          >
            Instalar agora
          </Button>
          <p className="text-muted mt-2 text-center text-[12.5px]">
            Seu navegador aceita instalar direto — sem precisar do menu.
          </p>
        </div>
      )}

      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="bg-accentsoft text-accent grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold">
              {i + 1}
            </span>
            <span className="text-ink pt-1 text-[14.5px] leading-relaxed">{step}</span>
          </li>
        ))}
      </ol>

      <div className="bg-surface2 border-line mt-4 flex gap-3 rounded-2xl border px-4 py-3">
        <IconShare className="text-muted mt-0.5 shrink-0" width={18} height={18} />
        <p className="text-muted text-[13px] leading-relaxed">
          Depois de instalado, os dados ficam guardados no aparelho. Desinstalar o app apaga os
          dados junto — por isso vale exportar um backup de vez em quando.
        </p>
      </div>
    </Sheet>
  )
}
