import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/shared/lib/utils'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { useUIStore } from '@/core/store/ui-store'
import { executeCommand, useCommandContext } from '@/core/commands'
import { PluginSlot } from '@/core/plugin-runtime'
import {
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  Search,
  Settings,
} from 'lucide-react'

/**
 * Left-side toolbar actions (sidebar toggle + compact workspace title).
 * Place this after window controls on macOS, or at the start on Windows/Linux.
 */
export function TitleBarLeftActions({ title }: { title?: string }) {
  const { t } = useTranslation()
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const focusMode = useUIStore(state => state.focusMode)
  const toggleLeftSidebar = useUIStore(state => state.toggleLeftSidebar)
  const isSidebarOpen = leftSidebarVisible && !focusMode

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <Button
        onClick={toggleLeftSidebar}
        variant="ghost"
        size="icon"
        className={cn(
          'h-7 w-7 text-foreground/70 hover:text-foreground',
          isSidebarOpen && 'bg-foreground/6 text-foreground'
        )}
        title={t(
          isSidebarOpen
            ? 'titlebar.hideLeftSidebar'
            : 'titlebar.showLeftSidebar'
        )}
        aria-label={t(
          isSidebarOpen
            ? 'titlebar.hideLeftSidebar'
            : 'titlebar.showLeftSidebar'
        )}
      >
        {isSidebarOpen ? (
          <PanelLeftClose className="h-3.5 w-3.5" />
        ) : (
          <PanelLeft className="h-3.5 w-3.5" />
        )}
      </Button>
      {title && (
        <span className="hidden truncate text-xs font-medium text-foreground/80 sm:inline-block">
          {title}
        </span>
      )}
      <PluginSlot name="titlebar-left" />
    </div>
  )
}

/**
 * Centered interactive command pill that launches the Command Palette.
 */
export function TitleBarCommandPill() {
  const { t } = useTranslation()
  const platform = usePlatform()
  const shortcut = formatShortcut(platform, 'K')

  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-40">
      <button
        type="button"
        data-no-drag="true"
        onClick={() => useUIStore.getState().setCommandPaletteOpen(true)}
        className="pointer-events-auto flex h-7 w-full max-w-xs items-center justify-between gap-2 rounded-lg border border-border/70 bg-canvas/85 px-2.5 text-xs text-muted-foreground shadow-2xs transition-colors hover:border-border hover:bg-canvas hover:text-foreground md:max-w-sm"
        title={t('titlebar.commandPlaceholder')}
        aria-label={t('commandPalette.title')}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="truncate">{t('titlebar.commandPlaceholder')}</span>
        </span>
        <Kbd className="h-4.5 shrink-0 px-1.5 text-[10px]">{shortcut}</Kbd>
      </button>
    </div>
  )
}

/**
 * Right-side toolbar actions (focus mode, inspector toggle, settings).
 * Place this before window controls on Windows, or at the end on macOS/Linux.
 */
export function TitleBarRightActions() {
  const { t } = useTranslation()
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const focusMode = useUIStore(state => state.focusMode)
  const toggleRightSidebar = useUIStore(state => state.toggleRightSidebar)
  const toggleFocusMode = useUIStore(state => state.toggleFocusMode)
  const commandContext = useCommandContext()
  const isInspectorOpen = rightSidebarVisible && !focusMode

  const handleOpenPreferences = async () => {
    const result = await executeCommand('open-preferences', commandContext)
    if (!result.success && result.error) {
      commandContext.showToast(result.error, 'error')
    }
  }

  return (
    <div className="flex items-center gap-1">
      <PluginSlot name="titlebar-right" />
      <Button
        onClick={toggleFocusMode}
        variant="ghost"
        size="icon"
        className={cn(
          'h-7 w-7 text-foreground/70 hover:text-foreground',
          focusMode && 'bg-brand-soft text-brand hover:text-brand'
        )}
        title={t(
          focusMode ? 'titlebar.exitFocusMode' : 'titlebar.enterFocusMode'
        )}
        aria-label={t(
          focusMode ? 'titlebar.exitFocusMode' : 'titlebar.enterFocusMode'
        )}
      >
        {focusMode ? (
          <Minimize2 className="h-3.5 w-3.5" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" />
        )}
      </Button>

      <Button
        onClick={toggleRightSidebar}
        variant="ghost"
        size="icon"
        className={cn(
          'h-7 w-7 text-foreground/70 hover:text-foreground',
          isInspectorOpen && 'bg-foreground/6 text-foreground'
        )}
        title={t(
          isInspectorOpen
            ? 'titlebar.hideRightSidebar'
            : 'titlebar.showRightSidebar'
        )}
        aria-label={t(
          isInspectorOpen
            ? 'titlebar.hideRightSidebar'
            : 'titlebar.showRightSidebar'
        )}
      >
        {isInspectorOpen ? (
          <PanelRightClose className="h-3.5 w-3.5" />
        ) : (
          <PanelRight className="h-3.5 w-3.5" />
        )}
      </Button>

      <Button
        onClick={handleOpenPreferences}
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-foreground/70 hover:text-foreground"
        title={t('titlebar.settings')}
        aria-label={t('titlebar.settings')}
      >
        <Settings className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

interface TitleBarTitleProps {
  title?: string
}

/**
 * Centered title for the title bar (kept for custom title bar compositions).
 */
export function TitleBarTitle({ title = 'Tauri App' }: TitleBarTitleProps) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <span className="text-sm font-medium text-foreground/80">{title}</span>
    </div>
  )
}

/**
 * Combined toolbar content for simple layouts.
 */
export function TitleBarContent({ title = 'Tauri App' }: TitleBarTitleProps) {
  return (
    <>
      <TitleBarLeftActions title={title} />
      <TitleBarCommandPill />
      <TitleBarRightActions />
    </>
  )
}
