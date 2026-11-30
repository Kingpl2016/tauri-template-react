import { useEffect } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { PluginSlot, usePluginStore } from '@/core/plugin-runtime'
import {
  BUILTIN_OUTPUT_PAGE_KEY,
  MAX_BOTTOM_SPLIT_PANES,
  type RightDockPaneInstance,
  useUIStore,
} from '@/core/store/ui-store'
import { DockContainer } from './DockContainer'
import { useZoneCatalog } from './view-routing'

interface BottomPanelProps {
  className?: string
}

export function BottomPanel({ className }: BottomPanelProps) {
  const { t } = useTranslation()
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const bottomPanelVisible = useUIStore(state => state.bottomPanelVisible)
  const bottomPanelMaximized = useUIStore(state => state.bottomPanelMaximized)
  const bottomPanelMode = useUIStore(state => state.bottomPanelMode)
  const bottomPanelPanes = useUIStore(state => state.bottomPanelPanes)
  const bottomPanelActiveInstanceId = useUIStore(
    state => state.bottomPanelActiveInstanceId
  )
  const bottomSlots = usePluginStore(state => state.slots['bottom-panel'])
  const catalog = useZoneCatalog('bottom-panel')
  const isFloating = canvasStyle === 'floating' && !focusMode

  const validKeys = new Set(catalog.map(item => item.key))
  const validPanes = bottomPanelPanes.filter(pane =>
    validKeys.has(pane.pageKey)
  )
  const fallbackKey =
    (validKeys.has(BUILTIN_OUTPUT_PAGE_KEY) ? BUILTIN_OUTPUT_PAGE_KEY : null) ??
    catalog[0]?.key ??
    null

  useEffect(() => {
    if (!bottomPanelVisible || validPanes.length > 0 || !fallbackKey) return
    useUIStore.getState().openBottomPane(fallbackKey)
  }, [bottomPanelVisible, validPanes.length, fallbackKey])

  const effectivePanes: readonly RightDockPaneInstance[] =
    validPanes.length > 0
      ? validPanes
      : fallbackKey
        ? [{ instanceId: 'default-bottom-pane', pageKey: fallbackKey }]
        : []

  const headerActions = (
    <div className="flex shrink-0 items-center gap-0.5 pl-1">
      <button
        type="button"
        onClick={() => useUIStore.getState().toggleBottomPanelMaximized()}
        title={t(
          bottomPanelMaximized
            ? 'bottomPanel.restoreSize'
            : 'bottomPanel.maximizeSize'
        )}
        aria-label={t(
          bottomPanelMaximized
            ? 'bottomPanel.restoreSize'
            : 'bottomPanel.maximizeSize'
        )}
        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
      >
        {bottomPanelMaximized ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5" />
        )}
      </button>
      <button
        type="button"
        onClick={() => useUIStore.getState().setBottomPanelVisible(false)}
        title={t('bottomPanel.close')}
        aria-label={t('bottomPanel.close')}
        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )

  return (
    <section
      aria-label={t('bottomPanel.ariaLabel')}
      data-testid="bottom-panel"
      className={cn(
        'flex h-full flex-col overflow-hidden bg-shell',
        isFloating ? 'p-1.5 pt-0.5' : 'border-t border-border/60',
        className
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          isFloating &&
            'rounded-xl border border-border/70 bg-canvas/85 shadow-2xs'
        )}
      >
        {effectivePanes.length > 0 ? (
          <DockContainer
            zone="bottom-panel"
            orientation="horizontal"
            mode={bottomPanelMode}
            catalog={catalog}
            panes={effectivePanes}
            activeInstanceId={bottomPanelActiveInstanceId}
            maxPanes={MAX_BOTTOM_SPLIT_PANES}
            headerExtraActions={headerActions}
            onSelectInstance={id =>
              useUIStore.getState().setBottomPanelActiveInstance(id)
            }
            onOpenPage={(pageKey, opts) => {
              useUIStore.getState().openBottomPane(pageKey, opts)
            }}
            onCloseInstance={id => useUIStore.getState().closeBottomPane(id)}
            onReorder={(id, dir) =>
              useUIStore.getState().reorderBottomPane(id, dir)
            }
            onReplacePage={(id, pageKey) =>
              useUIStore.getState().replaceBottomPanePage(id, pageKey)
            }
            onModeChange={mode =>
              useUIStore
                .getState()
                .setBottomPanelMode(mode === 'split' ? 'split' : 'tabs')
            }
            onMoveView={(pageKey, targetZone) =>
              useUIStore.getState().moveViewToZone(pageKey, targetZone)
            }
          />
        ) : bottomSlots.length > 0 ? (
          <PluginSlot name="bottom-panel" />
        ) : null}
      </div>
    </section>
  )
}
