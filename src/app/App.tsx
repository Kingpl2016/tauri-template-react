import { useEffect } from 'react'
import { useSquareCornersEffect } from '@/shared/hooks/useSquareCornersEffect'
import { AppProviders } from './providers/AppProviders'
import { MainWindow } from './shell/MainWindow'
import { bootstrapApp } from './bootstrap'
import './styles/app.css'

function App() {
  useSquareCornersEffect()

  useEffect(() => {
    return bootstrapApp()
  }, [])

  return (
    <AppProviders>
      <MainWindow />
    </AppProviders>
  )
}

export default App
