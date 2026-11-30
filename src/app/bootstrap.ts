import { initializeCommandSystem } from '@/core/commands'
import { initializePlugins } from '@/core/plugin-runtime'
import { buildAppMenu, setupMenuLanguageListener } from '@/core/tauri/menu'
import { initializeLanguage } from '@/core/i18n/language-init'
import { logger } from '@/core/tauri/logger'
import { cleanupOldFiles } from '@/core/tauri/recovery'
import { commands } from '@/core/tauri/tauri-bindings'
import { checkForAppUpdates } from '@/core/tauri/updater'
import { builtinPlugins } from '@/plugins'

export function bootstrapApp(): () => void {
  logger.info('Frontend application starting up')

  initializeCommandSystem()
  initializePlugins(builtinPlugins).catch(error => {
    logger.error('Failed to initialize plugins', { error })
  })

  let updateTimer: ReturnType<typeof setTimeout> | null = null

  const initApp = async () => {
    try {
      const prefs = await commands.loadPreferences()
      const savedLanguage = prefs.language ?? null

      await initializeLanguage(savedLanguage)
      await buildAppMenu()
      setupMenuLanguageListener()

      if (prefs.autoCheckUpdates !== false) {
        updateTimer = setTimeout(() => {
          void checkForAppUpdates({ silentIfUpToDate: true })
        }, 5000)
      }
    } catch (error) {
      logger.warn('Failed to initialize language or menu', { error })
    }
  }

  void initApp()

  cleanupOldFiles().catch(error => {
    logger.warn('Failed to cleanup old recovery files', { error })
  })

  return () => {
    if (updateTimer !== null) {
      clearTimeout(updateTimer)
    }
  }
}
