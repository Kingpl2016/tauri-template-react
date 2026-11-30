import { check } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { toast } from 'sonner'
import i18n from '@/core/i18n/config'
import { logger } from '@/core/tauri/logger'

export interface UpdateCheckOutcome {
  status: 'up-to-date' | 'available' | 'error'
  version?: string
  error?: string
}

/**
 * Checks for application updates and shows a non-blocking Sonner toast
 * when an update is available (with an Install & Restart action).
 */
export async function checkForAppUpdates(options?: {
  silentIfUpToDate?: boolean
}): Promise<UpdateCheckOutcome> {
  const silent = options?.silentIfUpToDate ?? false
  try {
    const update = await check()
    if (!update) {
      if (!silent) {
        toast.success(i18n.t('preferences.general.upToDate'))
      }
      return { status: 'up-to-date' }
    }

    logger.info(`Update available: ${update.version}`)
    toast.info(
      i18n.t('preferences.general.updateAvailableTitle', {
        version: update.version,
      }),
      {
        duration: 12000,
        action: {
          label: i18n.t('preferences.general.updateInstallAction'),
          onClick: () => {
            void installAndRelaunchUpdate(update)
          },
        },
      }
    )
    return { status: 'available', version: update.version }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`Update check failed: ${message}`)
    if (!silent) {
      toast.error(i18n.t('preferences.general.updateCheckFailed'), {
        description: message,
      })
    }
    return { status: 'error', error: message }
  }
}

async function installAndRelaunchUpdate(
  update: NonNullable<Awaited<ReturnType<typeof check>>>
): Promise<void> {
  try {
    await update.downloadAndInstall(event => {
      if (event.event === 'Started') {
        logger.info(`Downloading ${event.data.contentLength} bytes`)
      } else if (event.event === 'Finished') {
        logger.info('Download complete, installing...')
      }
    })
    await relaunch()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`Update installation failed: ${message}`)
    toast.error(i18n.t('preferences.general.updateCheckFailed'), {
      description: message,
    })
  }
}
