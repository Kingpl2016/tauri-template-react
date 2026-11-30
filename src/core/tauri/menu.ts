/**
 * Application menu builder using Tauri's JavaScript API.
 *
 * This module creates native menus from JavaScript, enabling i18n support
 * through react-i18next. Menus are rebuilt when the language changes.
 */
import {
  Menu,
  MenuItem,
  Submenu,
  PredefinedMenuItem,
} from '@tauri-apps/api/menu'
import i18n from '@/core/i18n/config'
import { useUIStore } from '@/core/store/ui-store'
import { logger } from '@/core/tauri/logger'
import { checkForAppUpdates } from '@/core/tauri/updater'
import { getPlatform } from '@/shared/hooks/use-platform'

/**
 * Build and set the application menu with translated labels.
 * Skips on Windows where a custom frameless titlebar is used.
 */
let menuBuildSeq = 0

export async function buildAppMenu(): Promise<Menu | null> {
  if (getPlatform() === 'windows') {
    return null
  }

  const seq = ++menuBuildSeq
  const t = i18n.t.bind(i18n)
  const appName = t('app.name')

  try {
    const [appMenuItems, viewMenuItems] = await Promise.all([
      Promise.all([
        MenuItem.new({
          id: 'about',
          text: t('menu.about', { appName }),
          action: handleAbout,
        }),
        PredefinedMenuItem.new({ item: 'Separator' }),
        MenuItem.new({
          id: 'check-updates',
          text: t('menu.checkForUpdates'),
          action: handleCheckForUpdates,
        }),
        PredefinedMenuItem.new({ item: 'Separator' }),
        MenuItem.new({
          id: 'preferences',
          text: t('menu.preferences'),
          accelerator: 'CmdOrCtrl+,',
          action: handleOpenPreferences,
        }),
        PredefinedMenuItem.new({ item: 'Separator' }),
        PredefinedMenuItem.new({
          item: 'Hide',
          text: t('menu.hide', { appName }),
        }),
        PredefinedMenuItem.new({
          item: 'HideOthers',
          text: t('menu.hideOthers'),
        }),
        PredefinedMenuItem.new({
          item: 'ShowAll',
          text: t('menu.showAll'),
        }),
        PredefinedMenuItem.new({ item: 'Separator' }),
        PredefinedMenuItem.new({
          item: 'Quit',
          text: t('menu.quit', { appName }),
        }),
      ]),
      Promise.all([
        MenuItem.new({
          id: 'toggle-left-sidebar',
          text: t('menu.toggleLeftSidebar'),
          accelerator: 'CmdOrCtrl+1',
          action: handleToggleLeftSidebar,
        }),
        MenuItem.new({
          id: 'toggle-right-sidebar',
          text: t('menu.toggleRightSidebar'),
          accelerator: 'CmdOrCtrl+2',
          action: handleToggleRightSidebar,
        }),
        PredefinedMenuItem.new({ item: 'Separator' }),
        MenuItem.new({
          id: 'toggle-focus-mode',
          text: t('menu.toggleFocusMode'),
          accelerator: 'CmdOrCtrl+\\',
          action: handleToggleFocusMode,
        }),
      ]),
    ])

    const [appSubmenu, viewSubmenu] = await Promise.all([
      Submenu.new({ text: appName, items: appMenuItems }),
      Submenu.new({ text: t('menu.view'), items: viewMenuItems }),
    ])

    const menu = await Menu.new({
      items: [appSubmenu, viewSubmenu],
    })

    if (seq !== menuBuildSeq) {
      return menu
    }

    await menu.setAsAppMenu()

    logger.info('Application menu built successfully')
    return menu
  } catch (error) {
    logger.error('Failed to build application menu', { error })
    throw error
  }
}

/**
 * Set up a listener to rebuild the menu when the language changes.
 * Returns an unsubscribe function for cleanup.
 */
export function setupMenuLanguageListener(): () => void {
  const handler = async () => {
    logger.info('Language changed, rebuilding menu')
    try {
      await buildAppMenu()
    } catch (error) {
      logger.error('Failed to rebuild menu on language change', { error })
    }
  }
  i18n.on('languageChanged', handler)
  return () => i18n.off('languageChanged', handler)
}

// Menu action handlers

function handleAbout(): void {
  logger.info('About menu item clicked')
  useUIStore.getState().openPreferences('about')
}

async function handleCheckForUpdates(): Promise<void> {
  logger.info('Check for Updates menu item clicked')
  await checkForAppUpdates({ silentIfUpToDate: false })
}

function handleOpenPreferences(): void {
  logger.info('Preferences menu item clicked')
  useUIStore.getState().setPreferencesOpen(true)
}

function handleToggleLeftSidebar(): void {
  logger.info('Toggle Left Sidebar menu item clicked')
  useUIStore.getState().toggleLeftSidebar()
}

function handleToggleRightSidebar(): void {
  logger.info('Toggle Right Sidebar menu item clicked')
  useUIStore.getState().toggleRightSidebar()
}

function handleToggleFocusMode(): void {
  logger.info('Toggle Focus Mode menu item clicked')
  useUIStore.getState().toggleFocusMode()
}
