import { lazy, Suspense, useRef } from 'react'
import type { ImperativePanelGroupHandle } from 'react-resizable-panels'
import { useTranslation } from 'react-i18next'
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@/components/ui/resizable'
import { TitleBar } from '@/app/shell/titlebar/TitleBar'
import { ActivityRail } from './ActivityRail'
import { LeftSideBar } from './LeftSideBar'
import { RightSideBar } from './RightSideBar'
import { RightDockRail } from './RightDockRail'
import { MainWindowContent } from './MainWindowContent'
import { APP_SHELL_CONFIG } from '@/app/app.config'
import { Toaster } from 'sonner'
import { useTheme } from '@/core/hooks/use-theme'
import { usePreferences } from '@/core/services/preferences'
import { useUIStore } from '@/core/store/ui-store'
import { useMainWindowEventListeners } from '@/core/hooks/useMainWindowEventListeners'
import { PluginSlot, usePluginStore } from '@/core/plugin-runtime'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { cn } from '@/shared/lib/utils'

const LazyCommandPalette = lazy(() =>
  import('@/core/command-palette/CommandPalette').then(m => ({
    default: m.CommandPalette,
  }))
)
const LazyPreferencesDialog = lazy(() =>
  import('@/core/preferences/PreferencesDialog').then(m => ({
    default: m.PreferencesDialog,
  }))
)

/**
 * Layout sizing configuration for resizable panels.
 * All values are percentages of total width.
 * Sidebar defaults + main default must equal 100.
 */
const LAYOUT = {
  leftSidebar: { default: 20, min: 14, max: 38 },
  rightSidebar: { default: 20, min: 15, max: 38 },
  main: { min: 32 },
} as const

// Main content default is calculated to ensure totals sum to 100%
const MAIN_CONTENT_DEFAULT =
  100 - LAYOUT.leftSidebar.default - LAYOUT.rightSidebar.default

export function MainWindow() {
  const { t, i18n } = useTranslation()
  const { theme } = useTheme()
  const platform = usePlatform()
  const { data: preferences } = usePreferences()
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockRailVisible = useUIStore(state => state.rightDockRailVisible)
  const focusMode = useUIStore(state => state.focusMode)
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const commandPaletteOpen = useUIStore(state => state.commandPaletteOpen)
  const preferencesOpen = useUIStore(state => state.preferencesOpen)
  const pluginCount = usePluginStore(state => Object.keys(state.records).length)

  const showLeftSidebar = leftSidebarVisible && !focusMode
  const showRightSidebar = rightSidebarVisible && !focusMode
  const isFloating = canvasStyle === 'floating' && !focusMode
  const restoreLayout = preferences?.restoreLayout ?? true

  // Set up global event listeners (keyboard shortcuts, etc.)
  useMainWindowEventListeners()

  const handleToggleStatusLanguage = () => {
    const nextLng = i18n.language.startsWith('zh') ? 'en' : 'zh'
    void i18n.changeLanguage(nextLng)
  }

  const handleResetLayout = () => {
    panelGroupRef.current?.setLayout([
      LAYOUT.leftSidebar.default,
      MAIN_CONTENT_DEFAULT,
      LAYOUT.rightSidebar.default,
    ])
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden rounded-[var(--app-corner-radius)] bg-shell text-foreground">
      <TitleBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!focusMode && APP_SHELL_CONFIG.layout.showLeftRail && <ActivityRail />}

        <ResizablePanelGroup
          ref={panelGroupRef}
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-layout' : undefined}
        >
          <ResizablePanel
            defaultSize={LAYOUT.leftSidebar.default}
            minSize={LAYOUT.leftSidebar.min}
            maxSize={LAYOUT.leftSidebar.max}
            className={cn(!showLeftSidebar && 'hidden')}
          >
            <LeftSideBar />
          </ResizablePanel>

          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!showLeftSidebar && 'hidden')}
          />

          <ResizablePanel
            defaultSize={MAIN_CONTENT_DEFAULT}
            minSize={LAYOUT.main.min}
          >
            <MainWindowContent />
          </ResizablePanel>

          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!showRightSidebar && 'hidden')}
          />

          <ResizablePanel
            defaultSize={LAYOUT.rightSidebar.default}
            minSize={LAYOUT.rightSidebar.min}
            maxSize={LAYOUT.rightSidebar.max}
            className={cn(!showRightSidebar && 'hidden')}
          >
            <RightSideBar />
          </ResizablePanel>
        </ResizablePanelGroup>

        {!focusMode &&
          APP_SHELL_CONFIG.layout.showRightRail &&
          rightDockRailVisible && <RightDockRail />}
      </div>

      {/* Micro telemetry status bar */}
      {!focusMode && APP_SHELL_CONFIG.layout.showStatusBar && (
        <footer className="flex h-[26px] shrink-0 items-center justify-between border-t border-border/60 bg-shell px-3 text-[11px] text-muted-foreground select-none">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="tabular-nums">
                {t('statusbar.ready', { count: pluginCount })}
              </span>
            </span>
            <PluginSlot name="statusbar-left" />
          </div>
          <div className="flex items-center gap-2.5">
            <PluginSlot name="statusbar-right" />
            <button
              type="button"
              onClick={handleToggleStatusLanguage}
              title={t('statusbar.switchLanguage')}
              aria-label={t('statusbar.switchLanguage')}
              className="rounded px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
            >
              {i18n.language.startsWith('zh') ? '中文' : 'EN'}
            </button>
            <span className="hidden text-muted-foreground/80 sm:inline">
              {formatShortcut(platform, 'K')} {t('statusbar.commandsHint')} ·{' '}
              {formatShortcut(platform, '\\')} {t('statusbar.focusHint')}
            </span>
          </div>
        </footer>
      )}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <LazyCommandPalette />
        </Suspense>
      )}
      {preferencesOpen && (
        <Suspense fallback={null}>
          <LazyPreferencesDialog />
        </Suspense>
      )}
      <PluginSlot name="overlays" />
      <Toaster
        position="bottom-right"
        theme={
          theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'system'
        }
        className="toaster group"
        toastOptions={{
          classNames: {
            toast:
              'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
            description: 'group-[.toast]:text-muted-foreground',
            actionButton:
              'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
            cancelButton:
              'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
          },
        }}
      />
    </div>
  )
}
