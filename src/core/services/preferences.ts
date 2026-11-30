import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/core/i18n/config'
import { logger } from '@/core/tauri/logger'
import { commands, type AppPreferences } from '@/core/tauri/tauri-bindings'
import { queryClient } from '@/shared/lib/query-client'

export const DEFAULT_PREFERENCES: Required<AppPreferences> = {
  theme: 'system',
  language: null,
  canvasStyle: 'floating',
  accentColor: 'indigo',
  uiDensity: 'default',
  squareCorners: false,
  restoreLayout: true,
  autoCheckUpdates: true,
  notificationsEnabled: true,
  developerMode: false,
  logLevel: 'info',
}

const PREFERENCES_CACHE_OPTIONS = {
  staleTime: 1000 * 60 * 5,
  gcTime: 1000 * 60 * 10,
} as const

export const preferencesQueryKeys = {
  all: ['preferences'] as const,
  preferences: () => [...preferencesQueryKeys.all] as const,
}

export async function fetchNormalizedPreferences(): Promise<
  Required<AppPreferences>
> {
  logger.debug('Loading preferences from backend')
  try {
    const preferences = await commands.loadPreferences()
    logger.info('Preferences loaded successfully', { preferences })
    return { ...DEFAULT_PREFERENCES, ...preferences }
  } catch (error) {
    logger.warn('Failed to load preferences, using defaults', { error })
    return { ...DEFAULT_PREFERENCES }
  }
}

export function ensurePreferences(): Promise<Required<AppPreferences>> {
  return queryClient.ensureQueryData({
    queryKey: preferencesQueryKeys.preferences(),
    queryFn: fetchNormalizedPreferences,
    staleTime: PREFERENCES_CACHE_OPTIONS.staleTime,
  })
}

export function usePreferences() {
  return useQuery({
    queryKey: preferencesQueryKeys.preferences(),
    queryFn: fetchNormalizedPreferences,
    ...PREFERENCES_CACHE_OPTIONS,
  })
}

export function useSavePreferences() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: async (preferences: AppPreferences) => {
      const normalized: Required<AppPreferences> = {
        ...DEFAULT_PREFERENCES,
        ...preferences,
      }
      logger.debug('Saving preferences to backend', { preferences: normalized })
      try {
        await commands.savePreferences(normalized)
        logger.info('Preferences saved successfully')
        return normalized
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        logger.error('Failed to save preferences', { error, preferences })
        toast.error(i18n.t('toast.error.generic'), { description: message })
        throw new Error(message)
      }
    },
    onSuccess: normalized => {
      client.setQueryData(preferencesQueryKeys.preferences(), normalized)
      logger.info('Preferences cache updated')
      toast.success(i18n.t('toast.success.preferencesSaved'))
    },
  })
}

export function usePatchPreferences() {
  const { data: preferences } = usePreferences()
  const savePreferences = useSavePreferences()
  const current: Required<AppPreferences> = {
    ...DEFAULT_PREFERENCES,
    ...preferences,
  }

  const patch = (partial: Partial<AppPreferences>) => {
    savePreferences.mutate({ ...current, ...partial })
  }

  return {
    preferences: current,
    patch,
    saveAll: (next: AppPreferences) => savePreferences.mutate(next),
    isPending: savePreferences.isPending,
  }
}
