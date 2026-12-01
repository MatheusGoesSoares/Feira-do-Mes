import { useEffect, useState } from 'react'
import { useRoute } from './lib/router'
import { ThemeProvider } from './lib/theme'
import { ConfirmProvider, ToastProvider } from './components/ui'
import { TabBar } from './components/Screen'
import { IconBasket } from './components/icons'
import { seedIfEmpty } from './db/seed'
import HomePage from './pages/HomePage'
import TripPage from './pages/TripPage'
import StatsPage from './pages/StatsPage'
import SettingsPage from './pages/SettingsPage'

function Boot() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3">
      <div className="bg-accentbg text-accentfg grid h-16 w-16 animate-pulse place-items-center rounded-[18px]">
        <IconBasket width={34} height={34} strokeWidth={1.9} />
      </div>
      <p className="text-muted text-[14px]">Carregando sua feira…</p>
    </div>
  )
}

function Routes() {
  const route = useRoute()

  if (route.name === 'trip') return <TripPage tripId={route.id} />

  return (
    <>
      {route.name === 'home' && <HomePage />}
      {route.name === 'stats' && <StatsPage />}
      {route.name === 'settings' && <SettingsPage />}
      <TabBar active={route.name} />
    </>
  )
}

export default function App() {
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let cancelled = false
    seedIfEmpty()
      .catch((err) => console.error('Falha ao preparar os dados de exemplo:', err))
      .finally(() => {
        if (!cancelled) setBooting(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>{booting ? <Boot /> : <Routes />}</ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
