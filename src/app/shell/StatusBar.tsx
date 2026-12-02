import type { MouseEvent } from 'react'
import { Command, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolveManifestText, resolvePluginText } from '@/core/i18n'
import { PluginSlot, usePluginStore } from '@/core/plugin-runtime'
import {
  type ResolvedContextMenuEntry,
  useUIStore,
} from '@/core/store/ui-store'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'

export function StatusBar() {
  const { t, i18n } = useTranslation()
  const platform = usePlatform()
  const languageVisible = useUIStore(state => state.statusBarLanguageVisible)
  const hintsVisible = useUIStore(state => state.statusBarHintsVisible)
  const hiddenPluginKeys = useUIStore(state => state.hiddenStatusBarPluginKeys)

  const handleToggleLanguage = () => {
    const nextLng = i18n.language.startsWith('zh') ? 'en' : 'zh'
    void i18n.changeLanguage(nextLng)
  }

  const handleContextMenu = (event: MouseEvent<HTMLElement>) => {
    if (event.defaultPrevented) return
    event.preventDefault()

    const ui = useUIStore.getState()
    const plugins = usePluginStore.getState()
    const slotContributions = [
      ...plugins.slots['statusbar-left'],
      ...plugins.slots['statusbar-right'],
    ]

    const entries: ResolvedContextMenuEntry[] = [
      { type: 'label', label: t('statusbar.menu.widgetsSection') },
      {
        id: 'statusbar:toggle-language',
        label: t('statusbar.menu.languageSwitcher'),
        checked: ui.statusBarLanguageVisible,
        onSelect: () =>
          useUIStore
            .getState()
            .setStatusBarLanguageVisible(!ui.statusBarLanguageVisible),
      },
      {
        id: 'statusbar:toggle-hints',
        label: t('statusbar.menu.shortcutHints'),
        checked: ui.statusBarHintsVisible,
        onSelect: () =>
          useUIStore
            .getState()
            .setStatusBarHintsVisible(!ui.statusBarHintsVisible),
      },
    ]

    for (const slotItem of slotContributions) {
      const record = plugins.records[slotItem.pluginId]
      const fallbackName = record
        ? resolveManifestText(
            record.manifest.nameI18n,
            record.manifest.name,
            i18n.language
          )
        : slotItem.pluginId
      const itemLabel =
        slotItem.label || slotItem.labelKey
          ? resolvePluginText(
              t,
              slotItem.pluginId,
              slotItem.labelKey,
              slotItem.label ?? fallbackName
            )
          : fallbackName

      entries.push({
        id: `statusbar:slot:${slotItem.key}`,
        label: itemLabel,
        checked: !ui.hiddenStatusBarPluginKeys.includes(slotItem.key),
        onSelect: () =>
          useUIStore.getState().toggleStatusBarPluginKey(slotItem.key),
      })
    }

    if (plugins.statusBarMenuItems.length > 0) {
      entries.push(
        { type: 'separator' },
        { type: 'label', label: t('statusbar.menu.extensionsSection') }
      )
      for (const item of plugins.statusBarMenuItems) {
        const checked =
          typeof item.checked === 'function' ? item.checked() : item.checked
        const disabled =
          typeof item.disabled === 'function' ? item.disabled() : item.disabled
        entries.push({
          id: item.key,
          label: resolvePluginText(t, item.pluginId, item.labelKey, item.label),
          icon: item.icon,
          shortcut: item.shortcut,
          checked,
          disabled,
          onSelect: item.onSelect,
        })
      }
    }

    entries.push(
      { type: 'separator' },
      { type: 'label', label: t('statusbar.menu.workbenchSection') },
      {
        id: 'statusbar:left-sidebar',
        label: t('statusbar.menu.leftSidebar'),
        checked: ui.leftSidebarVisible,
        shortcut: 'mod+1',
        onSelect: () => useUIStore.getState().toggleLeftSidebar(),
      },
      {
        id: 'statusbar:bottom-panel',
        label: t('statusbar.menu.bottomPanel'),
        checked: ui.bottomPanelVisible,
        shortcut: 'mod+j',
        onSelect: () => useUIStore.getState().toggleBottomPanel(),
      },
      {
        id: 'statusbar:right-sidebar',
        label: t('statusbar.menu.rightSidebar'),
        checked: ui.rightSidebarVisible,
        shortcut: 'mod+2',
        onSelect: () => useUIStore.getState().toggleRightSidebar(),
      },
      {
        id: 'statusbar:command-palette',
        label: t('commandPalette.title'),
        icon: Command,
        shortcut: 'mod+k',
        onSelect: () => useUIStore.getState().setCommandPaletteOpen(true),
      },
      { type: 'separator' },
      {
        id: 'statusbar:hide',
        label: t('statusbar.menu.hideStatusBar'),
        icon: EyeOff,
        onSelect: () => useUIStore.getState().setStatusBarVisible(false),
      }
    )

    ui.openContextMenu({
      x: event.clientX,
      y: event.clientY,
      entries,
    })
  }

  return (
    <footer
      onContextMenu={handleContextMenu}
      className="flex h-[26px] shrink-0 items-center justify-between border-t border-border/60 bg-shell px-3 text-[11px] text-muted-foreground select-none"
    >
      <div className="flex items-center gap-2.5">
        <PluginSlot name="statusbar-left" excludeKeys={hiddenPluginKeys} />
      </div>
      <div className="flex items-center gap-2.5">
        <PluginSlot name="statusbar-right" excludeKeys={hiddenPluginKeys} />
        {languageVisible && (
          <button
            type="button"
            onClick={handleToggleLanguage}
            title={t('statusbar.switchLanguage')}
            aria-label={t('statusbar.switchLanguage')}
            className="rounded px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            {i18n.language.startsWith('zh') ? '中文' : 'EN'}
          </button>
        )}
        {hintsVisible && (
          <span className="hidden text-muted-foreground/80 sm:inline">
            {formatShortcut(platform, 'K')} {t('statusbar.commandsHint')} ·{' '}
            {formatShortcut(platform, 'J')} {t('statusbar.bottomPanelHint')}
          </span>
        )}
      </div>
    </footer>
  )
}
