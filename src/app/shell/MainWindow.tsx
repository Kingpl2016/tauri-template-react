import { lazy, Suspense, useEffect, useRef } from 'react'
import type { ImperativePanelGroupHandle } from 'react-resizable-panels'
import { Toaster } from 'sonner'
import { TitleBar } from '@/app/shell/titlebar/TitleBar'
import { useMainWindowEventListeners } from '@/core/hooks/useMainWindowEventListeners'
import { useTheme } from '@/core/hooks/use-theme'
import { PluginSlot } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { ActivityRail } from './ActivityRail'
import { CompactNavRail } from './CompactNavRail'
import { FloatingPaneHost } from './FloatingPaneHost'
import { LeftSideBar } from './LeftSideBar'
import { RightSideBar } from './RightSideBar'
import { StatusBar } from './StatusBar'
import { WorkbenchLayoutGrid } from './WorkbenchLayoutGrid'

const WORKBENCH_LAYOUT = {
  primarySidebar: { default: 20, min: 14, max: 38 },
  secondarySidebar: { default: 24, min: 16, max: 42 },
  main: { min: 30 },
  bottomPanel: { default: 28, min: 14, max: 65 },
} as const

const MAIN_CONTENT_DEFAULT =
  100 -
  WORKBENCH_LAYOUT.primarySidebar.default -
  WORKBENCH_LAYOUT.secondarySidebar.default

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

function AppToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      position="bottom-right"
      theme={theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'system'}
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
  )
}

export function MainWindow() {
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
  const isPrimaryLeft = primarySideBarPosition === 'left'

  useMainWindowEventListeners()

  useEffect(() => {
    if (layoutResetVersion === 0) return
    const { bottomPanelAlignment: align, primarySideBarPosition: primaryPos } =
      useUIStore.getState()
    const leftDefault =
      primaryPos === 'left'
        ? WORKBENCH_LAYOUT.primarySidebar.default
        : WORKBENCH_LAYOUT.secondarySidebar.default
    const rightDefault =
      primaryPos === 'left'
        ? WORKBENCH_LAYOUT.secondarySidebar.default
        : WORKBENCH_LAYOUT.primarySidebar.default

    const horizontal = horizontalGroupRef.current
    if (horizontal) {
      if (align === 'left') {
        horizontal.setLayout([100 - rightDefault, rightDefault])
      } else if (align === 'right') {
        horizontal.setLayout([leftDefault, 100 - leftDefault])
      } else {
        horizontal.setLayout([leftDefault, MAIN_CONTENT_DEFAULT, rightDefault])
      }
    }

    const vertical = verticalGroupRef.current
    if (vertical && vertical.getLayout().length === 2) {
      vertical.setLayout([
        100 - WORKBENCH_LAYOUT.bottomPanel.default,
        WORKBENCH_LAYOUT.bottomPanel.default,
      ])
    }
  }, [layoutResetVersion])

  const handleResetLayout = () => {
    useUIStore.getState().resetWorkbenchLayout()
  }

  const leftEdge = {
    visible: isPrimaryLeft ? showPrimarySidebar : showSecondaryPanelInGrid,
    spec: isPrimaryLeft
      ? WORKBENCH_LAYOUT.primarySidebar
      : WORKBENCH_LAYOUT.secondarySidebar,
    content: isPrimaryLeft ? <LeftSideBar /> : <RightSideBar />,
  }
  const rightEdge = {
    visible: isPrimaryLeft ? showSecondaryPanelInGrid : showPrimarySidebar,
    spec: isPrimaryLeft
      ? WORKBENCH_LAYOUT.secondarySidebar
      : WORKBENCH_LAYOUT.primarySidebar,
    content: isPrimaryLeft ? <RightSideBar /> : <LeftSideBar />,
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
          <WorkbenchLayoutGrid
            bottomPanelAlignment={bottomPanelAlignment}
            showBottomPanel={showBottomPanel}
            bottomPanelMaximized={bottomPanelMaximized}
            isFloating={isFloating}
            leftEdge={leftEdge}
            rightEdge={rightEdge}
            bottomPanelSpec={WORKBENCH_LAYOUT.bottomPanel}
            mainMinSize={WORKBENCH_LAYOUT.main.min}
            horizontalGroupRef={horizontalGroupRef}
            verticalGroupRef={verticalGroupRef}
            onResetLayout={handleResetLayout}
          />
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

      {showStatusBar && <StatusBar />}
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
      <AppToaster />
    </div>
  )
}
