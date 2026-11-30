import { initializeCommandSystem } from '@/core/commands'
import { initializePlugins } from '@/core/plugin-runtime'
import { ensurePreferences } from '@/core/services/preferences'
import { useUIStore } from '@/core/store/ui-store'
import { buildAppMenu, setupMenuLanguageListener } from '@/core/tauri/menu'
import { initializeLanguage } from '@/core/i18n/language-init'
import { logger } from '@/core/tauri/logger'
import { cleanupOldFiles } from '@/core/tauri/recovery'
import { commands } from '@/core/tauri/tauri-bindings'
import { checkForAppUpdates } from '@/core/tauri/updater'
import { builtinPlugins } from '@/plugins'

function waitForNextPaint(): Promise<void> {
  return new Promise(resolve => {
    if (
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      resolve()
      return
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve())
    })
  })
}

export function bootstrapApp(): () => void {
  logger.info('Frontend application starting up')

  let disposed = false
  let frontendSignaled = false
  let updateTimer: ReturnType<typeof setTimeout> | null = null
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null
  let menuCleanup: (() => void) | null = null

  const signalFrontendReady = async () => {
    if (frontendSignaled || disposed) return
    frontendSignaled = true
    try {
      await commands.setComplete('frontend')
    } catch (error) {
      logger.warn('Failed to signal frontend startup completion', { error })
    }
  }

  // Safety fallback so splashscreen never hangs if initialization stalls
  const readyFallbackTimer = setTimeout(() => {
    void signalFrontendReady()
  }, 4500)

  initializeCommandSystem()

  const pluginsPromise = initializePlugins(builtinPlugins).catch(error => {
    logger.error('Failed to initialize plugins', { error })
  })

  const layoutPromise = useUIStore
    .getState()
    .hydrateWorkbenchLayout()
    .catch(error => {
      logger.warn('Failed to hydrate workbench layout', { error })
    })

  const initApp = async () => {
    try {
      const prefs = await ensurePreferences()
      const savedLanguage = prefs.language ?? null

      await Promise.all([
        initializeLanguage(savedLanguage),
        pluginsPromise,
        layoutPromise,
      ])
      await waitForNextPaint()
      await signalFrontendReady()

      if (disposed) return

      // Non-critical startup work runs after main window is revealed
      void buildAppMenu().catch(error => {
        logger.warn('Failed to build application menu', { error })
      })
      menuCleanup = setupMenuLanguageListener()

      cleanupTimer = setTimeout(() => {
        cleanupOldFiles().catch(error => {
          logger.warn('Failed to cleanup old recovery files', { error })
        })
      }, 3000)

      if (prefs.autoCheckUpdates !== false) {
        updateTimer = setTimeout(() => {
          void checkForAppUpdates({ silentIfUpToDate: true })
        }, 5000)
      }
    } catch (error) {
      logger.warn('Failed to initialize language or plugins', { error })
      await signalFrontendReady()
    }
  }

  void initApp()

  return () => {
    disposed = true
    clearTimeout(readyFallbackTimer)
    if (cleanupTimer !== null) {
      clearTimeout(cleanupTimer)
    }
    if (updateTimer !== null) {
      clearTimeout(updateTimer)
    }
    menuCleanup?.()
  }
}
