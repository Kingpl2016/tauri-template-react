import { Suspense, useState } from 'react'
import { Maximize2, Minimize2, PanelRight, Puzzle, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { resolvePluginText } from '@/core/i18n'
import { PluginBoundary, usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { buildAllDockItems } from './view-routing'

/**
 * Renders panels temporarily popped out into floating modal preview dialogs.
 */
export function FloatingPaneHost() {
  const floatingKeys = useUIStore(state => state.floatingModalPageKeys)

  if (floatingKeys.length === 0) {
    return null
  }

  return <FloatingPaneHostInner floatingKeys={floatingKeys} />
}

function FloatingPaneHostInner({
  floatingKeys,
}: {
  floatingKeys: readonly string[]
}) {
  const { t } = useTranslation()
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const bottomPages = usePluginStore(state => state.pages['bottom-panel'])
  const viewLocations = useUIStore(state => state.viewLocations)
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({})

  const allItems = buildAllDockItems(rightPages, bottomPages, viewLocations)
  const itemMap = new Map(allItems.map(item => [item.key, item]))

  return (
    <>
      {floatingKeys.map((pageKey, index) => {
        const item = itemMap.get(pageKey)
        if (!item) return null
        const Component = item.component
        const Icon = item.icon ?? Puzzle
        const expanded = Boolean(expandedKeys[pageKey])
        const title =
          item.isBuiltin && item.titleKey
            ? t(item.titleKey)
            : resolvePluginText(t, item.pluginId, item.titleKey, item.title)

        return (
          <Dialog
            key={pageKey}
            open
            onOpenChange={open => {
              if (!open) {
                useUIStore.getState().closeFloatingPane(pageKey)
              }
            }}
          >
            <DialogContent
              showCloseButton={false}
              style={{
                zIndex: 50 + index,
              }}
              className={cn(
                'flex flex-col gap-0 overflow-hidden p-0 transition-opacity',
                expanded
                  ? 'h-[86vh] w-[90vw] sm:max-w-[90vw]'
                  : 'h-[72vh] w-[520px] max-w-[92vw] sm:max-w-[560px]'
              )}
            >
              <DialogHeader className="flex h-10 shrink-0 flex-row items-center justify-between gap-2 border-b border-border/60 bg-shell/70 px-3 py-0">
                <DialogTitle className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                  <span className="truncate">{title}</span>
                </DialogTitle>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      useUIStore.getState().closeFloatingPane(pageKey)
                      useUIStore
                        .getState()
                        .moveViewToZone(pageKey, 'right-sidebar')
                    }}
                    title={t('dock.dockBackRight')}
                    aria-label={t('dock.dockBackRight')}
                    className="flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
                  >
                    <PanelRight className="h-3 w-3" />
                    <span className="hidden sm:inline">
                      {t('dock.dockBackShort')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedKeys(prev => ({
                        ...prev,
                        [pageKey]: !prev[pageKey],
                      }))
                    }
                    title={t(
                      expanded
                        ? 'bottomPanel.restoreSize'
                        : 'bottomPanel.maximizeSize'
                    )}
                    aria-label={t(
                      expanded
                        ? 'bottomPanel.restoreSize'
                        : 'bottomPanel.maximizeSize'
                    )}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
                  >
                    {expanded ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      useUIStore.getState().closeFloatingPane(pageKey)
                    }
                    title={t('dock.closePane')}
                    aria-label={t('dock.closePane')}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </DialogHeader>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas">
                {item.isBuiltin ? (
                  <Suspense fallback={null}>
                    <Component instanceId={`floating-${pageKey}`} />
                  </Suspense>
                ) : (
                  <PluginBoundary pluginId={item.pluginId}>
                    <Suspense fallback={null}>
                      <Component instanceId={`floating-${pageKey}`} />
                    </Suspense>
                  </PluginBoundary>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )
      })}
    </>
  )
}
