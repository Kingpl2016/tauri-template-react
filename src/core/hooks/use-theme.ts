import { use, useSyncExternalStore } from 'react'
import {
  getSystemPrefersDark,
  resolveEffectiveTheme,
  subscribeSystemPrefersDark,
  ThemeProviderContext,
} from '@/shared/lib/theme-context'

export const useTheme = () => use(ThemeProviderContext)

export function useResolvedTheme(): 'light' | 'dark' {
  const { theme } = useTheme()
  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemPrefersDark,
    getSystemPrefersDark,
    () => false
  )
  return resolveEffectiveTheme(theme, systemPrefersDark)
}
