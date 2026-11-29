import { check } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { initializeCommandSystem } from '@/core/commands'
import { initializePlugins } from '@/core/plugin-runtime'
import { buildAppMenu, setupMenuLanguageListener } from '@/core/tauri/menu'
import { initializeLanguage } from '@/core/i18n/language-init'
import { logger } from '@/core/tauri/logger'
import { cleanupOldFiles } from '@/core/tauri/recovery'
import { commands } from '@/core/tauri/tauri-bindings'
import { builtinPlugins } from '@/plugins'

async function checkForUpdates(): Promise<void> {
  try {
    const update = await check()
    if (!update) return

    logger.info(`Update available: ${update.version}`)
    const shouldUpdate = confirm(
      `Update available: ${update.version}\n\nWould you like to install this update now?`
    )
    if (!shouldUpdate) return

    try {
      await update.downloadAndInstall(event => {
        switch (event.event) {
          case 'Started':
            logger.info(`Downloading ${event.data.contentLength} bytes`)
            break
          case 'Progress':
            logger.info(`Downloaded: ${event.data.chunkLength} bytes`)
            break
          case 'Finished':
            logger.info('Download complete, installing...')
            break
        }
      })

      const shouldRestart = confirm(
        'Update completed successfully!\n\nWould you like to restart the app now to use the new version?'
      )
      if (shouldRestart) {
        await relaunch()
      }
    } catch (updateError) {
      logger.error(`Update installation failed: ${String(updateError)}`)
      alert(
        `Update failed: There was a problem with the automatic download.\n\n${String(updateError)}`
      )
    }
  } catch (checkError) {
    logger.error(`Update check failed: ${String(checkError)}`)
  }
}

export function bootstrapApp(): () => void {
  logger.info('Frontend application starting up')

  initializeCommandSystem()
  initializePlugins(builtinPlugins).catch(error => {
    logger.error('Failed to initialize plugins', { error })
  })

  const initLanguageAndMenu = async () => {
    try {
      const prefs = await commands.loadPreferences()
      const savedLanguage = prefs.language ?? null

      await initializeLanguage(savedLanguage)
      await buildAppMenu()
      setupMenuLanguageListener()
    } catch (error) {
      logger.warn('Failed to initialize language or menu', { error })
    }
  }

  initLanguageAndMenu()

  cleanupOldFiles().catch(error => {
    logger.warn('Failed to cleanup old recovery files', { error })
  })

  const updateTimer = setTimeout(checkForUpdates, 5000)
  return () => clearTimeout(updateTimer)
}
