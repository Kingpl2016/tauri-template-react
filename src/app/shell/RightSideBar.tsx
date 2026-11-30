import { useEffect } from 'react'
import { Layers } from 'lucide-react'
import type { WorkspaceSelection } from '@/core/plugin-api'
import { cn } from '@/shared/lib/utils'
import {
  PluginSlot,
  pluginStateChannel,
  usePluginStore,
} from '@/core/plugin-runtime'
import {
  BUILTIN_INSPECTOR_PAGE_KEY,
  type RightDockPaneInstance,
  useUIStore,
} from '@/core/store/ui-store'
import { APP_SHELL_CONFIG } from '@/app/app.config'
import { BuiltinInspectorPane } from './BuiltinInspectorPane'
import { DockContainer, type DockCatalogItem } from './DockContainer'

interface RightSideBarProps {
  children?: React.ReactNode
  className?: string
}

export function RightSideBar({ children, className }: RightSideBarProps) {
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const rightDockPanes = useUIStore(state => state.rightDockPanes)
  const rightDockActiveInstanceId = useUIStore(
    state => state.rightDockActiveInstanceId
  )
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const activeRightPageKey = usePluginStore(
    state => state.activePageKeys['right-sidebar']
  )
  const rightSlots = usePluginStore(state => state.slots['right-sidebar'])
  const isFloating = canvasStyle === 'floating' && !focusMode

  const catalog: DockCatalogItem[] = [
    ...rightPages.map(page => ({
      key: page.key,
      pluginId: page.pluginId,
      title: page.title,
      titleKey: page.titleKey,
      icon: page.icon,
      component: page.component,
      keepAlive: page.keepAlive,
      allowMultiple: page.allowMultiple,
    })),
    ...(APP_SHELL_CONFIG.layout.enableBuiltinInspector
      ? [
          {
            key: BUILTIN_INSPECTOR_PAGE_KEY,
            pluginId: 'builtin',
            title: 'Inspector',
            titleKey: 'inspector.title',
            icon: Layers,
            component: BuiltinInspectorPane,
            keepAlive: true,
            allowMultiple: false,
            isBuiltin: true,
          },
        ]
      : []),
  ]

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

  // Selection-driven auto-focus for industry/design inspectors (`workspace:selection`)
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
        'flex h-full flex-col overflow-hidden bg-shell',
        isFloating ? 'p-1.5 pt-1 pl-0.5' : 'border-l border-border/60',
        className
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          isFloating &&
            'rounded-xl border border-border/70 bg-canvas/75 shadow-2xs'
        )}
      >
        {children ??
          (effectivePanes.length > 0 ? (
            <DockContainer
              zone="right"
              orientation="vertical"
              mode={rightDockMode}
              catalog={catalog}
              panes={effectivePanes}
              activeInstanceId={rightDockActiveInstanceId}
              maxPanes={APP_SHELL_CONFIG.layout.rightDockMaxSplit}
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
            />
          ) : rightSlots.length > 0 ? (
            <PluginSlot name="right-sidebar" />
          ) : (
            <BuiltinInspectorPane />
          ))}
      </div>
    </div>
  )
}
