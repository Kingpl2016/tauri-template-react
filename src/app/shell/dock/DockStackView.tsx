import type { HTMLAttributes } from 'react'
import { ChevronDown, ChevronRight, Layers, Puzzle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DockZone } from '@/core/plugin-api'
import { cn } from '@/shared/lib/utils'
import {
  AddPanePopover,
  DockPaneQuickActions,
  PaneBody,
} from './DockPaneControls'
import type { DockCatalogItem, LabeledDockPane } from './types'

export function DockStackView({
  zone,
  labeledPanes,
  catalog,
  openPageKeys,
  maxPanes,
  isDragOver,
  dropProps,
  resolveTitle,
  onOpenPage,
  onCloseInstance,
  onToggleCollapsed,
  onMoveView,
  onPopoutView,
}: {
  zone: DockZone
  labeledPanes: readonly LabeledDockPane[]
  catalog: readonly DockCatalogItem[]
  openPageKeys: ReadonlySet<string>
  maxPanes: number
  isDragOver: boolean
  dropProps: HTMLAttributes<HTMLDivElement>
  resolveTitle: (item: DockCatalogItem) => string
  onOpenPage: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => void
  onCloseInstance: (instanceId: string) => void
  onToggleCollapsed?: (instanceId: string) => void
  onMoveView?: (pageKey: string, targetZone: DockZone) => void
  onPopoutView?: (pageKey: string) => void
}) {
  const { t } = useTranslation()

  return (
    <div
      data-dock-zone={zone}
      data-dock-mode="stack"
      {...dropProps}
      className={cn(
        'flex min-h-0 flex-1 flex-col divide-y divide-border/60 overflow-y-auto',
        isDragOver && 'ring-2 ring-inset ring-brand/60'
      )}
    >
      <div className="flex h-8 shrink-0 items-center justify-between px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        <span>{t('dock.mode.stack')}</span>
        {labeledPanes.length < maxPanes && (
          <AddPanePopover
            triggerTitle={t('dock.addPane')}
            preferSplit={false}
            catalog={catalog}
            openPageKeys={openPageKeys}
            resolveTitle={resolveTitle}
            onOpenPage={onOpenPage}
          />
        )}
      </div>

      {labeledPanes.map(entry => {
        const { pane, item, displayTitle } = entry
        const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
        const collapsed = Boolean(pane.collapsed)
        return (
          <section
            key={pane.instanceId}
            data-pane-instance={pane.instanceId}
            className={cn(
              'flex flex-col',
              !collapsed && 'min-h-[220px] flex-1'
            )}
          >
            <div className="flex h-8 shrink-0 items-center justify-between gap-1 bg-shell/40 px-2">
              <button
                type="button"
                onClick={() => onToggleCollapsed?.(pane.instanceId)}
                aria-expanded={!collapsed}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-start text-xs font-medium text-foreground"
              >
                {collapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
                <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="truncate">{displayTitle}</span>
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                <DockPaneQuickActions
                  zone={zone}
                  entry={entry}
                  canDuplicate={
                    item.allowMultiple && labeledPanes.length < maxPanes
                  }
                  splitOnDuplicate={false}
                  onDuplicate={onOpenPage}
                  onPopoutView={onPopoutView}
                  onMoveView={onMoveView}
                  onCloseInstance={onCloseInstance}
                />
              </div>
            </div>

            {!collapsed && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <PaneBody item={item} instanceId={pane.instanceId} />
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
