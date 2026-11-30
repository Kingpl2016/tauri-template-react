import { Fragment, type DragEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Layers, Puzzle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { RightDockMode } from '@/core/plugin-api'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { cn } from '@/shared/lib/utils'
import {
  AddPanePopover,
  DockPaneQuickActions,
  PaneBody,
} from './DockPaneControls'
import type { DockBaseViewProps, LabeledDockPane } from './types'

export function DockSplitView({
  zone,
  mode,
  orientation,
  labeledPanes,
  activeEntry,
  catalog,
  openPageKeys,
  maxPanes,
  isDragOver,
  dropProps,
  headerExtraActions,
  resolveTitle,
  startDragView,
  onSelectInstance,
  onOpenPage,
  onCloseInstance,
  onReorder,
  onReplacePage,
  onMoveView,
  onPopoutView,
}: DockBaseViewProps & {
  mode: Extract<RightDockMode, 'split' | 'columns'>
  orientation: 'vertical' | 'horizontal'
  activeEntry?: LabeledDockPane
  headerExtraActions?: ReactNode
  startDragView: (event: DragEvent<HTMLElement>, pageKey: string) => void
  onSelectInstance: (instanceId: string) => void
  onReorder: (instanceId: string, direction: 'up' | 'down') => void
  onReplacePage: (instanceId: string, pageKey: string) => void
}) {
  const { t } = useTranslation()
  const defaultSize = Math.floor(100 / labeledPanes.length)
  const splitDirection = mode === 'columns' ? 'horizontal' : orientation

  return (
    <div
      data-dock-zone={zone}
      data-dock-mode={mode}
      {...dropProps}
      className={cn(
        'flex min-h-0 flex-1 flex-col overflow-hidden',
        isDragOver && 'ring-2 ring-inset ring-brand/60'
      )}
    >
      <ResizablePanelGroup
        direction={splitDirection}
        autoSaveId={`dock-${zone}-${mode}-${labeledPanes.length}`}
      >
        {labeledPanes.map((entry, index) => {
          const { pane, item, displayTitle } = entry
          const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
          const isActive = pane.instanceId === activeEntry?.pane.instanceId
          return (
            <Fragment key={pane.instanceId}>
              {index > 0 && (
                <ResizableHandle
                  withHandle
                  className="bg-border/60 transition-colors hover:bg-brand/40"
                />
              )}
              <ResizablePanel defaultSize={defaultSize} minSize={18}>
                <div
                  data-pane-instance={pane.instanceId}
                  onMouseDown={() => onSelectInstance(pane.instanceId)}
                  className="flex h-full min-h-0 flex-col overflow-hidden"
                >
                  <div
                    draggable={Boolean(onMoveView)}
                    onDragStart={e => startDragView(e, pane.pageKey)}
                    className={cn(
                      'flex h-8 shrink-0 items-center justify-between gap-1 border-b border-border/60 px-2 text-[11px]',
                      isActive ? 'bg-brand-soft/30' : 'bg-shell/50'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                      <select
                        aria-label={t('dock.switchPane')}
                        value={item.key}
                        onChange={e =>
                          onReplacePage(pane.instanceId, e.target.value)
                        }
                        className="max-w-36 truncate rounded bg-transparent font-medium text-foreground outline-none hover:bg-foreground/6"
                      >
                        {catalog.map(opt => (
                          <option
                            key={opt.key}
                            value={opt.key}
                            className="bg-popover text-popover-foreground"
                          >
                            {resolveTitle(opt)}
                          </option>
                        ))}
                      </select>
                      {displayTitle.includes('#') && (
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {displayTitle.slice(displayTitle.lastIndexOf('#'))}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {index === 0 && labeledPanes.length < maxPanes && (
                        <AddPanePopover
                          triggerTitle={t('dock.splitAddPane')}
                          preferSplit
                          compact
                          catalog={catalog}
                          openPageKeys={openPageKeys}
                          resolveTitle={resolveTitle}
                          onOpenPage={onOpenPage}
                        />
                      )}
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => onReorder(pane.instanceId, 'up')}
                          title={t('dock.moveUp')}
                          aria-label={t('dock.moveUp')}
                          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                      )}
                      {index < labeledPanes.length - 1 && (
                        <button
                          type="button"
                          onClick={() => onReorder(pane.instanceId, 'down')}
                          title={t('dock.moveDown')}
                          aria-label={t('dock.moveDown')}
                          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      )}
                      <DockPaneQuickActions
                        zone={zone}
                        entry={entry}
                        canDuplicate={
                          item.allowMultiple && labeledPanes.length < maxPanes
                        }
                        splitOnDuplicate
                        onDuplicate={onOpenPage}
                        onPopoutView={onPopoutView}
                        onMoveView={onMoveView}
                        onCloseInstance={onCloseInstance}
                      />
                      {index === labeledPanes.length - 1 && headerExtraActions}
                    </div>
                  </div>

                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    <PaneBody item={item} instanceId={pane.instanceId} />
                  </div>
                </div>
              </ResizablePanel>
            </Fragment>
          )
        })}
      </ResizablePanelGroup>
    </div>
  )
}
