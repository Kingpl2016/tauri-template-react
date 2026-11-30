import { Activity, Suspense, type ReactNode } from 'react'
import {
  PluginBoundary,
  PluginSlot,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { ActivityRail } from './ActivityRail'
import { useDockDropZone } from './dock/useDockDragDrop'
import { DockedLeftViewsList } from './sidebar/DockedLeftViewsList'
import { LeftSidebarPluginsView } from './sidebar/LeftSidebarPluginsView'
import { LeftSidebarTreeView } from './sidebar/LeftSidebarTreeView'
import { LeftSidebarWorkspaceFallback } from './sidebar/LeftSidebarWorkspaceFallback'
import { useZoneCatalog } from './view-routing'

interface LeftSideBarProps {
  children?: ReactNode
  className?: string
}

export function LeftSideBar({ children, className }: LeftSideBarProps) {
  const leftNavMode = useUIStore(state => state.leftNavMode)
  const activitySection = useUIStore(state => state.activitySection)
  const activityBarPosition = useUIStore(state => state.activityBarPosition)
  const primarySideBarPosition = useUIStore(
    state => state.primarySideBarPosition
  )
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const activityItems = usePluginStore(state => state.activityItems)
  const dockedLeftViews = useZoneCatalog('left-sidebar')
  const isFloating = canvasStyle === 'floating' && !focusMode

  const { isDragOver, dropProps } = useDockDropZone(
    'left-sidebar',
    (pageKey, zone) => useUIStore.getState().moveViewToZone(pageKey, zone)
  )

  const activePluginActivity = activitySection.startsWith('plugin:')
    ? activityItems.find(item => `plugin:${item.key}` === activitySection)
    : undefined
  const PluginSidebarView = activePluginActivity?.sidebarComponent

  return (
    <div
      data-dock-zone="left-sidebar"
      {...dropProps}
      className={cn(
        'flex h-full flex-col overflow-hidden bg-shell',
        !isFloating &&
          (primarySideBarPosition === 'left'
            ? 'border-r border-border/60'
            : 'border-l border-border/60'),
        isDragOver && 'ring-2 ring-inset ring-brand/60',
        className
      )}
    >
      {!focusMode &&
        leftNavMode === 'dual' &&
        activityBarPosition === 'top' && (
          <ActivityRail
            orientation="horizontal"
            side={primarySideBarPosition}
          />
        )}

      {children ??
        (leftNavMode === 'tree' ? (
          <LeftSidebarTreeView dockedLeftViews={dockedLeftViews} />
        ) : (
          <>
            <Activity
              mode={activitySection === 'workspace' ? 'visible' : 'hidden'}
            >
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <PluginSlot
                  name="left-sidebar"
                  fallback={<LeftSidebarWorkspaceFallback />}
                />

                <DockedLeftViewsList dockedLeftViews={dockedLeftViews} />
              </div>
            </Activity>
            <Activity
              mode={activitySection === 'plugins' ? 'visible' : 'hidden'}
            >
              <LeftSidebarPluginsView />
            </Activity>
            {activePluginActivity && PluginSidebarView && (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <PluginBoundary
                  key={activePluginActivity.key}
                  pluginId={activePluginActivity.pluginId}
                >
                  <Suspense fallback={null}>
                    <PluginSidebarView />
                  </Suspense>
                </PluginBoundary>
              </div>
            )}
          </>
        ))}
    </div>
  )
}
