import { useRoute } from './lib/router'
import { ThemeProvider } from './lib/theme'
import { ConfirmProvider, ToastProvider } from './components/ui'
import { TabBar } from './components/Screen'
import HomePage from './pages/HomePage'
import TripPage from './pages/TripPage'
import StatsPage from './pages/StatsPage'
import SettingsPage from './pages/SettingsPage'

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
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Routes />
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
