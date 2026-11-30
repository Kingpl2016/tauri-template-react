import { lazy, Suspense, useEffect, useRef } from 'react'
import type { ImperativePanelGroupHandle } from 'react-resizable-panels'
import { useTranslation } from 'react-i18next'
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@/components/ui/resizable'
import { TitleBar } from '@/app/shell/titlebar/TitleBar'
import { ActivityRail } from './ActivityRail'
import { BottomPanel } from './BottomPanel'
import { CompactNavRail } from './CompactNavRail'
import { FloatingPaneHost } from './FloatingPaneHost'
import { LeftSideBar } from './LeftSideBar'
import { RightSideBar } from './RightSideBar'
import { MainWindowContent } from './MainWindowContent'
import { Toaster } from 'sonner'
import { useTheme } from '@/core/hooks/use-theme'
import { usePreferences } from '@/core/services/preferences'
import { useUIStore } from '@/core/store/ui-store'
import { useMainWindowEventListeners } from '@/core/hooks/useMainWindowEventListeners'
import { PluginSlot } from '@/core/plugin-runtime'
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

const LAYOUT = {
  primarySidebar: { default: 20, min: 14, max: 38 },
  secondarySidebar: { default: 24, min: 16, max: 42 },
  main: { min: 30 },
  bottomPanel: { default: 28, min: 14, max: 65 },
} as const

const MAIN_CONTENT_DEFAULT =
  100 - LAYOUT.primarySidebar.default - LAYOUT.secondarySidebar.default

export function MainWindow() {
  const { t, i18n } = useTranslation()
  const { theme } = useTheme()
  const platform = usePlatform()
  const { data: preferences } = usePreferences()
  const horizontalGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const verticalGroupRef = useRef<ImperativePanelGroupHandle>(null)

  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const leftNavMode = useUIStore(state => state.leftNavMode)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const bottomPanelVisible = useUIStore(state => state.bottomPanelVisible)
  const bottomPanelMaximized = useUIStore(state => state.bottomPanelMaximized)
  const bottomPanelAlignment = useUIStore(state => state.bottomPanelAlignment)
  const activityBarPosition = useUIStore(state => state.activityBarPosition)
  const primarySideBarPosition = useUIStore(
    state => state.primarySideBarPosition
  )
  const statusBarVisible = useUIStore(state => state.statusBarVisible)
  const layoutResetVersion = useUIStore(state => state.layoutResetVersion)
  const focusMode = useUIStore(state => state.focusMode)
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const commandPaletteOpen = useUIStore(state => state.commandPaletteOpen)
  const preferencesOpen = useUIStore(state => state.preferencesOpen)

  const showPrimarySidebar =
    leftSidebarVisible && !focusMode && leftNavMode !== 'compact'
  const showSecondarySidebar = rightSidebarVisible && !focusMode
  const showSecondaryPanelInGrid =
    showSecondarySidebar && rightDockMode !== 'drawer'
  const showRightDrawer = showSecondarySidebar && rightDockMode === 'drawer'
  const showBottomPanel = bottomPanelVisible && !focusMode
  const showSideActivityRail =
    !focusMode && leftNavMode === 'dual' && activityBarPosition === 'side'
  const showCompactNavRail =
    !focusMode && leftSidebarVisible && leftNavMode === 'compact'
  const showStatusBar = !focusMode && statusBarVisible
  const isFloating = canvasStyle === 'floating' && !focusMode
  const restoreLayout = preferences?.restoreLayout ?? true
  const isPrimaryLeft = primarySideBarPosition === 'left'

  useMainWindowEventListeners()

  useEffect(() => {
    if (layoutResetVersion === 0) return
    horizontalGroupRef.current?.setLayout([
      LAYOUT.primarySidebar.default,
      MAIN_CONTENT_DEFAULT,
      LAYOUT.secondarySidebar.default,
    ])
    verticalGroupRef.current?.setLayout([
      100 - LAYOUT.bottomPanel.default,
      LAYOUT.bottomPanel.default,
    ])
  }, [layoutResetVersion])

  const handleToggleStatusLanguage = () => {
    const nextLng = i18n.language.startsWith('zh') ? 'en' : 'zh'
    void i18n.changeLanguage(nextLng)
  }

  const handleResetLayout = () => {
    useUIStore.getState().resetWorkbenchLayout()
  }

  const leftEdgeVisible = isPrimaryLeft
    ? showPrimarySidebar
    : showSecondaryPanelInGrid
  const rightEdgeVisible = isPrimaryLeft
    ? showSecondaryPanelInGrid
    : showPrimarySidebar

  const leftEdgeContent = isPrimaryLeft ? <LeftSideBar /> : <RightSideBar />
  const rightEdgeContent = isPrimaryLeft ? <RightSideBar /> : <LeftSideBar />

  const leftEdgeSpec = isPrimaryLeft
    ? LAYOUT.primarySidebar
    : LAYOUT.secondarySidebar
  const rightEdgeSpec = isPrimaryLeft
    ? LAYOUT.secondarySidebar
    : LAYOUT.primarySidebar

  const renderMainAndBottom = (
    topContent: React.ReactNode,
    saveKey: string
  ) => {
    if (!showBottomPanel) {
      return topContent
    }
    if (bottomPanelMaximized) {
      return <BottomPanel />
    }
    return (
      <ResizablePanelGroup
        ref={verticalGroupRef}
        direction="vertical"
        autoSaveId={restoreLayout ? saveKey : undefined}
      >
        <ResizablePanel
          defaultSize={100 - LAYOUT.bottomPanel.default}
          minSize={25}
        >
          {topContent}
        </ResizablePanel>
        <ResizableHandle
          floating={isFloating}
          onDoubleClick={handleResetLayout}
          title={t('shell.resetLayoutHint')}
        />
        <ResizablePanel
          defaultSize={LAYOUT.bottomPanel.default}
          minSize={LAYOUT.bottomPanel.min}
          maxSize={LAYOUT.bottomPanel.max}
        >
          <BottomPanel />
        </ResizablePanel>
      </ResizablePanelGroup>
    )
  }

  const renderWorkbenchColumns = () => {
    // 1. Justify: Bottom panel spans across the entire horizontal workbench
    if (bottomPanelAlignment === 'justify') {
      const topRow = (
        <ResizablePanelGroup
          ref={horizontalGroupRef}
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-layout' : undefined}
        >
          <ResizablePanel
            defaultSize={leftEdgeSpec.default}
            minSize={leftEdgeSpec.min}
            maxSize={leftEdgeSpec.max}
            className={cn(!leftEdgeVisible && 'hidden')}
          >
            {leftEdgeContent}
          </ResizablePanel>
          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!leftEdgeVisible && 'hidden')}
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
            className={cn(!rightEdgeVisible && 'hidden')}
          />
          <ResizablePanel
            defaultSize={rightEdgeSpec.default}
            minSize={rightEdgeSpec.min}
            maxSize={rightEdgeSpec.max}
            className={cn(!rightEdgeVisible && 'hidden')}
          >
            {rightEdgeContent}
          </ResizablePanel>
        </ResizablePanelGroup>
      )
      return renderMainAndBottom(topRow, 'main-window-bottom-justify')
    }

    // 2. Left alignment: Bottom panel spans under left sidebar + main content
    if (bottomPanelAlignment === 'left') {
      const leftAndMain = (
        <ResizablePanelGroup
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-left-align-top' : undefined}
        >
          <ResizablePanel
            defaultSize={leftEdgeSpec.default}
            minSize={leftEdgeSpec.min}
            maxSize={leftEdgeSpec.max}
            className={cn(!leftEdgeVisible && 'hidden')}
          >
            {leftEdgeContent}
          </ResizablePanel>
          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!leftEdgeVisible && 'hidden')}
          />
          <ResizablePanel
            defaultSize={100 - leftEdgeSpec.default}
            minSize={LAYOUT.main.min}
          >
            <MainWindowContent />
          </ResizablePanel>
        </ResizablePanelGroup>
      )
      return (
        <ResizablePanelGroup
          ref={horizontalGroupRef}
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-left-align' : undefined}
        >
          <ResizablePanel
            defaultSize={100 - rightEdgeSpec.default}
            minSize={40}
          >
            {renderMainAndBottom(leftAndMain, 'main-window-bottom-left')}
          </ResizablePanel>
          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!rightEdgeVisible && 'hidden')}
          />
          <ResizablePanel
            defaultSize={rightEdgeSpec.default}
            minSize={rightEdgeSpec.min}
            maxSize={rightEdgeSpec.max}
            className={cn(!rightEdgeVisible && 'hidden')}
          >
            {rightEdgeContent}
          </ResizablePanel>
        </ResizablePanelGroup>
      )
    }

    // 3. Right alignment: Bottom panel spans under main content + right sidebar
    if (bottomPanelAlignment === 'right') {
      const mainAndRight = (
        <ResizablePanelGroup
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-right-align-top' : undefined}
        >
          <ResizablePanel
            defaultSize={100 - rightEdgeSpec.default}
            minSize={LAYOUT.main.min}
          >
            <MainWindowContent />
          </ResizablePanel>
          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!rightEdgeVisible && 'hidden')}
          />
          <ResizablePanel
            defaultSize={rightEdgeSpec.default}
            minSize={rightEdgeSpec.min}
            maxSize={rightEdgeSpec.max}
            className={cn(!rightEdgeVisible && 'hidden')}
          >
            {rightEdgeContent}
          </ResizablePanel>
        </ResizablePanelGroup>
      )
      return (
        <ResizablePanelGroup
          ref={horizontalGroupRef}
          direction="horizontal"
          autoSaveId={restoreLayout ? 'main-window-right-align' : undefined}
        >
          <ResizablePanel
            defaultSize={leftEdgeSpec.default}
            minSize={leftEdgeSpec.min}
            maxSize={leftEdgeSpec.max}
            className={cn(!leftEdgeVisible && 'hidden')}
          >
            {leftEdgeContent}
          </ResizablePanel>
          <ResizableHandle
            floating={isFloating}
            onDoubleClick={handleResetLayout}
            title={t('shell.resetLayoutHint')}
            className={cn(!leftEdgeVisible && 'hidden')}
          />
          <ResizablePanel defaultSize={100 - leftEdgeSpec.default} minSize={40}>
            {renderMainAndBottom(mainAndRight, 'main-window-bottom-right')}
          </ResizablePanel>
        </ResizablePanelGroup>
      )
    }

    // 4. Center alignment (VS Code default): Bottom panel sits between left & right sidebars
    return (
      <ResizablePanelGroup
        ref={horizontalGroupRef}
        direction="horizontal"
        autoSaveId={restoreLayout ? 'main-window-layout' : undefined}
      >
        <ResizablePanel
          defaultSize={leftEdgeSpec.default}
          minSize={leftEdgeSpec.min}
          maxSize={leftEdgeSpec.max}
          className={cn(!leftEdgeVisible && 'hidden')}
        >
          {leftEdgeContent}
        </ResizablePanel>

        <ResizableHandle
          floating={isFloating}
          onDoubleClick={handleResetLayout}
          title={t('shell.resetLayoutHint')}
          className={cn(!leftEdgeVisible && 'hidden')}
        />

        <ResizablePanel
          defaultSize={MAIN_CONTENT_DEFAULT}
          minSize={LAYOUT.main.min}
        >
          {renderMainAndBottom(
            <MainWindowContent />,
            'main-window-bottom-center'
          )}
        </ResizablePanel>

        <ResizableHandle
          floating={isFloating}
          onDoubleClick={handleResetLayout}
          title={t('shell.resetLayoutHint')}
          className={cn(!rightEdgeVisible && 'hidden')}
        />

        <ResizablePanel
          defaultSize={rightEdgeSpec.default}
          minSize={rightEdgeSpec.min}
          maxSize={rightEdgeSpec.max}
          className={cn(!rightEdgeVisible && 'hidden')}
        >
          {rightEdgeContent}
        </ResizablePanel>
      </ResizablePanelGroup>
    )
  }

  return (
    <div
      data-primary-sidebar-position={primarySideBarPosition}
      data-bottom-panel-alignment={bottomPanelAlignment}
      className="flex h-screen w-full flex-col overflow-hidden rounded-[var(--app-corner-radius)] bg-shell text-foreground"
    >
      <TitleBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {showSideActivityRail && isPrimaryLeft && <ActivityRail side="left" />}
        {showCompactNavRail && isPrimaryLeft && <CompactNavRail side="left" />}

        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {renderWorkbenchColumns()}
          {showRightDrawer && (
            <div
              data-right-drawer="true"
              className={cn(
                'pointer-events-auto absolute inset-y-0 z-30 w-[360px] max-w-[85vw] p-1.5',
                isPrimaryLeft ? 'right-0' : 'left-0'
              )}
            >
              <RightSideBar isDrawer className="h-full" />
            </div>
          )}
        </div>

        {showCompactNavRail && !isPrimaryLeft && (
          <CompactNavRail side="right" />
        )}
        {showSideActivityRail && !isPrimaryLeft && (
          <ActivityRail side="right" />
        )}
      </div>

      {/* Micro telemetry status bar */}
      {showStatusBar && (
        <footer className="flex h-[26px] shrink-0 items-center justify-between border-t border-border/60 bg-shell px-3 text-[11px] text-muted-foreground select-none">
          <div className="flex items-center gap-2.5">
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
              {formatShortcut(platform, 'J')} {t('statusbar.bottomPanelHint')}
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
      <FloatingPaneHost />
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
