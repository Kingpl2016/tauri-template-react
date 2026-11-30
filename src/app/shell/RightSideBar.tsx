import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { WorkspaceSelection } from '@/core/plugin-api'
import { cn } from '@/shared/lib/utils'
import {
  PluginSlot,
  pluginStateChannel,
  usePluginStore,
} from '@/core/plugin-runtime'
import { type RightDockPaneInstance, useUIStore } from '@/core/store/ui-store'
import { APP_SHELL_CONFIG } from '@/app/app.config'
import { DockContainer } from './DockContainer'
import { useZoneCatalog } from './view-routing'

interface RightSideBarProps {
  children?: React.ReactNode
  className?: string
  isDrawer?: boolean
}

export function RightSideBar({
  children,
  className,
  isDrawer = false,
}: RightSideBarProps) {
  const { t } = useTranslation()
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const primarySideBarPosition = useUIStore(
    state => state.primarySideBarPosition
  )
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const rightDockPanes = useUIStore(state => state.rightDockPanes)
  const rightDockActiveInstanceId = useUIStore(
    state => state.rightDockActiveInstanceId
  )
  const activeRightPageKey = usePluginStore(
    state => state.activePageKeys['right-sidebar']
  )
  const rightSlots = usePluginStore(state => state.slots['right-sidebar'])
  const catalog = useZoneCatalog('right-sidebar')
  const isFloating = canvasStyle === 'floating' && !focusMode

  const validKeys = new Set(catalog.map(item => item.key))
  const validPanes = rightDockPanes.filter(pane => validKeys.has(pane.pageKey))
  const fallbackKey =
    (activeRightPageKey && validKeys.has(activeRightPageKey)
      ? activeRightPageKey
      : null) ??
    catalog[0]?.key ??
    null

  // Ensure the first visible open initializes at least one persisted pane instance
  useEffect(() => {
    if (!rightSidebarVisible || validPanes.length > 0 || !fallbackKey) return
    useUIStore.getState().openRightPane(fallbackKey)
  }, [rightSidebarVisible, validPanes.length, fallbackKey])

  // Selection-driven auto-focus for industry/design panels (`workspace:selection`)
  useEffect(() => {
    return pluginStateChannel.subscribe<WorkspaceSelection>(
      'shared:workspace:selection',
      selection => {
        if (!selection?.kind) return
        const pages = usePluginStore.getState().pages['right-sidebar']
        const matched = pages.find(
          page =>
            page.autoFocusOnSelection &&
            (!page.whenSelection || page.whenSelection.includes(selection.kind))
        )
        if (matched) {
          useUIStore.getState().openRightPane(matched.key)
        }
      },
      { immediate: false }
    )
  }, [])

  const effectivePanes: readonly RightDockPaneInstance[] =
    validPanes.length > 0
      ? validPanes
      : fallbackKey
        ? [{ instanceId: 'default-right-pane', pageKey: fallbackKey }]
        : []

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden',
        isDrawer
          ? 'bg-transparent'
          : cn(
              'bg-shell',
              isFloating
                ? primarySideBarPosition === 'left'
                  ? 'p-1.5 pt-1 pl-0.5'
                  : 'p-1.5 pt-1 pr-0.5'
                : primarySideBarPosition === 'left'
                  ? 'border-l border-border/60'
                  : 'border-r border-border/60'
            ),
        className
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          isDrawer
            ? 'rounded-xl border border-border/80 bg-canvas/95 shadow-2xl backdrop-blur-md'
            : isFloating &&
                'rounded-xl border border-border/70 bg-canvas/75 shadow-2xs'
        )}
      >
        {children ??
          (effectivePanes.length > 0 ? (
            <DockContainer
              zone="right-sidebar"
              orientation="vertical"
              mode={rightDockMode}
              catalog={catalog}
              panes={effectivePanes}
              activeInstanceId={rightDockActiveInstanceId}
              maxPanes={APP_SHELL_CONFIG.layout.rightDockMaxSplit}
              headerExtraActions={
                isDrawer ? (
                  <button
                    type="button"
                    onClick={() =>
                      useUIStore.getState().setRightSidebarVisible(false)
                    }
                    title={t('dock.closePane')}
                    aria-label={t('dock.closePane')}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : undefined
              }
              onSelectInstance={id =>
                useUIStore.getState().setRightDockActiveInstance(id)
              }
              onOpenPage={(pageKey, opts) => {
                useUIStore.getState().openRightPane(pageKey, opts)
              }}
              onCloseInstance={id => useUIStore.getState().closeRightPane(id)}
              onToggleCollapsed={id =>
                useUIStore.getState().toggleRightPaneCollapsed(id)
              }
              onReorder={(id, dir) =>
                useUIStore.getState().reorderRightPane(id, dir)
              }
              onReplacePage={(id, pageKey) =>
                useUIStore.getState().replaceRightPanePage(id, pageKey)
              }
              onModeChange={mode =>
                useUIStore.getState().setRightDockMode(mode)
              }
              onMoveView={(pageKey, targetZone) =>
                useUIStore.getState().moveViewToZone(pageKey, targetZone)
              }
              onPopoutView={pageKey =>
                useUIStore.getState().openFloatingPane(pageKey)
              }
            />
          ) : rightSlots.length > 0 ? (
            <PluginSlot name="right-sidebar" />
          ) : null)}
      </div>
    </div>
  )
}
