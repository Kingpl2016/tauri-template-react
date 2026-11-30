import { Suspense, useState } from 'react'
import {
  ArrowLeftRight,
  CopyPlus,
  Layers,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
  Plus,
  Puzzle,
  X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DockZone } from '@/core/plugin-api'
import { PluginBoundary } from '@/core/plugin-runtime'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import type { DockCatalogItem, LabeledDockPane } from './types'

export function MoveViewButton({
  currentZone,
  pageKey,
  onMoveView,
}: {
  currentZone: DockZone
  pageKey: string
  onMoveView: (pageKey: string, targetZone: DockZone) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const targets = (
    [
      {
        zone: 'left-sidebar',
        labelKey: 'layout.moveToPrimarySidebar',
        icon: PanelLeft,
      },
      {
        zone: 'right-sidebar',
        labelKey: 'layout.moveToRightDock',
        icon: PanelRight,
      },
      {
        zone: 'bottom-panel',
        labelKey: 'layout.moveToBottomPanel',
        icon: PanelBottom,
      },
    ] as const
  ).filter(item => item.zone !== currentZone)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('layout.moveView')}
          aria-label={t('layout.moveView')}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <ArrowLeftRight className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 p-1">
        <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('layout.moveView')}
        </div>
        {targets.map(target => {
          const Icon = target.icon
          return (
            <button
              key={target.zone}
              type="button"
              onClick={() => {
                onMoveView(pageKey, target.zone)
                setOpen(false)
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-foreground transition-colors hover:bg-accent"
            >
              <Icon className="h-3.5 w-3.5 text-brand" />
              <span>{t(target.labelKey)}</span>
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

export function PaneBody({
  item,
  instanceId,
}: {
  item: DockCatalogItem
  instanceId: string
}) {
  const Component = item.component
  const content = (
    <Suspense fallback={null}>
      <Component instanceId={instanceId} />
    </Suspense>
  )

  if (item.isBuiltin) {
    return content
  }

  return (
    <PluginBoundary key={instanceId} pluginId={item.pluginId}>
      {content}
    </PluginBoundary>
  )
}

export function AddPanePopover({
  triggerTitle,
  preferSplit,
  compact = false,
  catalog,
  openPageKeys,
  resolveTitle,
  onOpenPage,
}: {
  triggerTitle: string
  preferSplit: boolean
  compact?: boolean
  catalog: readonly DockCatalogItem[]
  openPageKeys: ReadonlySet<string>
  resolveTitle: (item: DockCatalogItem) => string
  onOpenPage: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={triggerTitle}
          aria-label={triggerTitle}
          className={cn(
            'flex shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground',
            compact ? 'h-5 w-5 rounded' : 'h-6 w-6 rounded-md'
          )}
        >
          <Plus className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 space-y-1 p-1.5">
        <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('dock.addPane')}
        </div>
        {catalog.map(item => {
          const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
          const canDuplicate = item.allowMultiple && openPageKeys.has(item.key)
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onOpenPage(item.key, {
                  split: preferSplit,
                  duplicate: canDuplicate,
                })
                setOpen(false)
              }}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs text-foreground transition-colors hover:bg-accent"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="truncate">{resolveTitle(item)}</span>
              </span>
              {canDuplicate && (
                <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] text-brand">
                  +1
                </span>
              )}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

export function DockPaneQuickActions({
  zone,
  entry,
  canDuplicate,
  splitOnDuplicate,
  size = 'sm',
  onDuplicate,
  onPopoutView,
  onMoveView,
  onCloseInstance,
}: {
  zone: DockZone
  entry: LabeledDockPane
  canDuplicate: boolean
  splitOnDuplicate: boolean
  size?: 'sm' | 'md'
  onDuplicate: (
    pageKey: string,
    options: { split: boolean; duplicate: boolean }
  ) => void
  onPopoutView?: (pageKey: string) => void
  onMoveView?: (pageKey: string, targetZone: DockZone) => void
  onCloseInstance?: (instanceId: string) => void
}) {
  const { t } = useTranslation()
  const btnClass =
    size === 'md'
      ? 'flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground'
      : 'flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground'
  const iconClass = size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'

  return (
    <>
      {canDuplicate && (
        <button
          type="button"
          onClick={() =>
            onDuplicate(entry.item.key, {
              split: splitOnDuplicate,
              duplicate: true,
            })
          }
          title={t('dock.duplicatePane')}
          aria-label={t('dock.duplicatePane')}
          className={btnClass}
        >
          <CopyPlus className={iconClass} />
        </button>
      )}
      {onPopoutView && (
        <button
          type="button"
          onClick={() => onPopoutView(entry.pane.pageKey)}
          title={t('dock.popoutPane')}
          aria-label={t('dock.popoutPane')}
          className={btnClass}
        >
          <PictureInPicture2 className={iconClass} />
        </button>
      )}
      {onMoveView && (
        <MoveViewButton
          currentZone={zone}
          pageKey={entry.pane.pageKey}
          onMoveView={onMoveView}
        />
      )}
      {onCloseInstance && (
        <button
          type="button"
          onClick={() => onCloseInstance(entry.pane.instanceId)}
          title={t('dock.closePane')}
          aria-label={`${t('dock.closePane')} ${entry.displayTitle}`}
          className={btnClass}
        >
          <X className={iconClass} />
        </button>
      )}
    </>
  )
}
