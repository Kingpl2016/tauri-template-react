import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logger } from '@/core/tauri/logger'
import { commands, type AppPreferences } from '@/core/tauri/tauri-bindings'

export const preferencesQueryKeys = {
  all: ['preferences'] as const,
  preferences: () => [...preferencesQueryKeys.all] as const,
}

export function usePreferences() {
  return useQuery({
    queryKey: preferencesQueryKeys.preferences(),
    queryFn: async (): Promise<AppPreferences> => {
      logger.debug('Loading preferences from backend')
      try {
        const preferences = await commands.loadPreferences()
        logger.info('Preferences loaded successfully', { preferences })
        return preferences
      } catch (error) {
        logger.warn('Failed to load preferences, using defaults', { error })
        return { theme: 'system', language: null }
      }
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
  })
}

export function useSavePreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (preferences: AppPreferences) => {
      logger.debug('Saving preferences to backend', { preferences })
      try {
        await commands.savePreferences(preferences)
        logger.info('Preferences saved successfully')
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        logger.error('Failed to save preferences', { error, preferences })
        toast.error('Failed to save preferences', { description: message })
        throw new Error(message)
      }
    },
    onSuccess: (_, preferences) => {
      queryClient.setQueryData(preferencesQueryKeys.preferences(), preferences)
      logger.info('Preferences cache updated')
      toast.success('Preferences saved')
    },
  })
}
