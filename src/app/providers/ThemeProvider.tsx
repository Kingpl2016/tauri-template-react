import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { emit } from '@tauri-apps/api/event'
import { ThemeProviderContext, type Theme } from '@/shared/lib/theme-context'
import { usePreferences } from '@/core/services/preferences'
import { logger, type LogLevel } from '@/core/tauri/logger'
import { setNotificationsEnabled } from '@/core/tauri/notifications'
import {
  useUIStore,
  type AccentColor,
  type CanvasStyle,
  type UIDensity,
} from '@/core/store/ui-store'

interface ThemeProviderProps {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'ui-theme',
}: ThemeProviderProps) {
  const [localTheme, setLocalTheme] = useState<Theme | null>(() => {
    try {
      return localStorage.getItem(storageKey) as Theme | null
    } catch {
      return null
    }
  })

  // Load theme & visual preferences from persistent preferences
  const { data: preferences } = usePreferences()
  const hasSyncedPreferences = useRef(false)

  const theme: Theme =
    localTheme ?? (preferences?.theme as Theme | undefined) ?? defaultTheme

  // Sync non-React external stores (Zustand UIStore, logger, notifications) once on load
  useLayoutEffect(() => {
    if (!preferences || hasSyncedPreferences.current) return
    hasSyncedPreferences.current = true
    const ui = useUIStore.getState()
    ui.hydrateAppearanceFromPreferences({
      canvasStyle:
        preferences.canvasStyle === 'floating' ||
        preferences.canvasStyle === 'flush'
          ? (preferences.canvasStyle as CanvasStyle)
          : undefined,
      accentColor: preferences.accentColor
        ? (preferences.accentColor as AccentColor)
        : undefined,
      uiDensity: preferences.uiDensity
        ? (preferences.uiDensity as UIDensity)
        : undefined,
      squareCorners:
        typeof preferences.squareCorners === 'boolean'
          ? preferences.squareCorners
          : undefined,
      developerMode:
        typeof preferences.developerMode === 'boolean'
          ? preferences.developerMode
          : undefined,
    })
    if (typeof preferences.notificationsEnabled === 'boolean') {
      setNotificationsEnabled(preferences.notificationsEnabled)
    }
    if (preferences.logLevel) {
      logger.setLevel(preferences.logLevel as LogLevel)
    }
  }, [preferences])

  useEffect(() => {
    const root = window.document.documentElement
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    const applyTheme = (isDark: boolean) => {
      root.classList.remove('light', 'dark')
      root.classList.add(isDark ? 'dark' : 'light')
    }

    if (theme === 'system') {
      applyTheme(mediaQuery.matches)

      const handleChange = (e: MediaQueryListEvent) => applyTheme(e.matches)
      mediaQuery.addEventListener('change', handleChange)
      return () => mediaQuery.removeEventListener('change', handleChange)
    }

    applyTheme(theme === 'dark')
  }, [theme])

  useEffect(() => {
    const handleExternalTheme = (event: Event) => {
      const next = (event as CustomEvent<Theme>).detail
      if (next === 'light' || next === 'dark' || next === 'system') {
        localStorage.setItem(storageKey, next)
        setLocalTheme(next)
      }
    }
    window.addEventListener('app:theme-set', handleExternalTheme)
    return () =>
      window.removeEventListener('app:theme-set', handleExternalTheme)
  }, [storageKey])

  const value = {
    theme,
    setTheme: (newTheme: Theme) => {
      try {
        localStorage.setItem(storageKey, newTheme)
      } catch {
        // Ignore storage errors in restricted environments
      }
      setLocalTheme(newTheme)
      // Notify other windows of theme change
      void emit('theme-changed', { theme: newTheme }).catch(() => undefined)
    },
  }

  return <ThemeProviderContext value={value}>{children}</ThemeProviderContext>
}
