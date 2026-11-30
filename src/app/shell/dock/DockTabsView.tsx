import {
  Activity,
  startTransition,
  type DragEvent,
  type ReactNode,
} from 'react'
import { Layers, Puzzle, Rows2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { RightDockMode } from '@/core/plugin-api'
import { cn } from '@/shared/lib/utils'
import {
  AddPanePopover,
  DockPaneQuickActions,
  PaneBody,
} from './DockPaneControls'
import type { DockBaseViewProps, LabeledDockPane } from './types'

export function DockTabsView({
  zone,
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
  onModeChange,
  onMoveView,
  onPopoutView,
}: DockBaseViewProps & {
  activeEntry?: LabeledDockPane
  headerExtraActions?: ReactNode
  startDragView: (event: DragEvent<HTMLElement>, pageKey: string) => void
  onSelectInstance: (instanceId: string) => void
  onModeChange: (mode: RightDockMode) => void
}) {
  const { t } = useTranslation()
  const activeId = activeEntry?.pane.instanceId ?? ''

  return (
    <div
      data-dock-zone={zone}
      data-dock-mode="tabs"
      {...dropProps}
      className={cn(
        'flex min-h-0 flex-1 flex-col overflow-hidden',
        isDragOver && 'ring-2 ring-inset ring-brand/60'
      )}
    >
      <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-border/60 px-1.5">
        <div
          role="tablist"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        >
          {labeledPanes.map(({ pane, item, displayTitle }) => {
            const isActive = pane.instanceId === activeId
            const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
            return (
              <div
                key={pane.instanceId}
                draggable={Boolean(onMoveView)}
                onDragStart={e => startDragView(e, pane.pageKey)}
                className={cn(
                  'group flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors',
                  isActive
                    ? 'bg-brand-soft font-medium text-brand'
                    : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                )}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() =>
                    startTransition(() => onSelectInstance(pane.instanceId))
                  }
                  className="flex items-center gap-1.5"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-28 truncate">{displayTitle}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCloseInstance(pane.instanceId)}
                  title={t('dock.closePane')}
                  aria-label={`${t('dock.closePane')} ${displayTitle}`}
                  className="rounded p-0.5 opacity-60 transition-opacity hover:bg-foreground/10 hover:opacity-100"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {activeEntry && (
            <DockPaneQuickActions
              zone={zone}
              entry={activeEntry}
              canDuplicate={
                activeEntry.item.allowMultiple && labeledPanes.length < maxPanes
              }
              splitOnDuplicate
              size="md"
              onDuplicate={onOpenPage}
              onPopoutView={onPopoutView}
              onMoveView={onMoveView}
            />
          )}
          <button
            type="button"
            onClick={() => onModeChange('split')}
            title={t('dock.mode.split')}
            aria-label={t('dock.mode.split')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <Rows2 className="h-3.5 w-3.5" />
          </button>
          <AddPanePopover
            triggerTitle={t('dock.addPane')}
            preferSplit={false}
            catalog={catalog}
            openPageKeys={openPageKeys}
            resolveTitle={resolveTitle}
            onOpenPage={onOpenPage}
          />
          {headerExtraActions}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {labeledPanes.map(({ pane, item }) => {
          const isActive = pane.instanceId === activeId
          if (!isActive && !item.keepAlive) {
            return null
          }
          return (
            <Activity
              key={pane.instanceId}
              mode={isActive ? 'visible' : 'hidden'}
            >
              <div
                data-pane-instance={pane.instanceId}
                aria-hidden={!isActive}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <PaneBody item={item} instanceId={pane.instanceId} />
              </div>
            </Activity>
          )
        })}
      </div>
    </div>
  )
}
