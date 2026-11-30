import {
  Check,
  CopyPlus,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
  Puzzle,
} from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import type { RoutedDockItem } from '../view-routing'

function resolveDockItemTitle(t: TFunction, item: RoutedDockItem): string {
  return item.isBuiltin && item.titleKey
    ? t(item.titleKey)
    : resolvePluginText(t, item.pluginId, item.titleKey, item.title)
}

export function RightPanelItemRow({
  item,
  checked,
  isFloating,
  instanceCount,
  onClosePopover,
}: {
  item: RoutedDockItem
  checked: boolean
  isFloating: boolean
  instanceCount: number
  onClosePopover: () => void
}) {
  const { t } = useTranslation()
  const Icon = item.icon ?? Puzzle
  const title = resolveDockItemTitle(t, item)

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition-colors',
        checked
          ? 'border-brand/30 bg-brand-soft/60 text-foreground'
          : 'border-border/60 bg-canvas/50 text-foreground hover:bg-accent/50'
      )}
    >
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={checked}
        onClick={() => useUIStore.getState().toggleRightPaneByKey(item.key)}
        className="flex min-w-0 flex-1 items-center gap-2 text-start"
      >
        <span
          className={cn(
            'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
            checked
              ? 'border-brand bg-brand text-brand-foreground'
              : 'border-border/80 bg-transparent'
          )}
        >
          {checked && <Check className="h-3 w-3" />}
        </span>
        <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
        <span className="truncate font-medium">{title}</span>
        {instanceCount > 1 && (
          <span className="shrink-0 rounded bg-brand-soft px-1 font-mono text-[10px] text-brand">
            ×{instanceCount}
          </span>
        )}
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        {item.allowMultiple && (
          <button
            type="button"
            onClick={() =>
              useUIStore.getState().openRightPane(item.key, {
                split: true,
                duplicate: true,
              })
            }
            title={t('dock.duplicatePane')}
            aria-label={`${t('dock.duplicatePane')} ${title}`}
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <CopyPlus className="h-3 w-3" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            useUIStore.getState().toggleFloatingPane(item.key)
            onClosePopover()
          }}
          title={t('dock.popoutPane')}
          aria-label={`${t('dock.popoutPane')} ${title}`}
          className={cn(
            'flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-foreground/8 hover:text-foreground',
            isFloating ? 'text-brand' : 'text-muted-foreground'
          )}
        >
          <PictureInPicture2 className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() =>
            useUIStore.getState().moveViewToZone(item.key, 'bottom-panel')
          }
          title={t('layout.moveToBottomPanel')}
          aria-label={`${t('layout.moveToBottomPanel')} ${title}`}
          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <PanelBottom className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() =>
            useUIStore.getState().moveViewToZone(item.key, 'left-sidebar')
          }
          title={t('layout.moveToPrimarySidebar')}
          aria-label={`${t('layout.moveToPrimarySidebar')} ${title}`}
          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <PanelLeft className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}

export function MovedPanelRow({
  item,
  onClosePopover,
}: {
  item: RoutedDockItem
  onClosePopover: () => void
}) {
  const { t } = useTranslation()
  const Icon = item.icon ?? Puzzle
  const title = resolveDockItemTitle(t, item)
  const zoneLabel =
    item.currentZone === 'bottom-panel'
      ? t('layout.moveToBottomPanel')
      : t('layout.moveToPrimarySidebar')

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-2 py-1.5">
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium text-foreground">{title}</span>
        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
          {zoneLabel}
        </span>
      </span>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => {
            useUIStore.getState().openFloatingPane(item.key)
            onClosePopover()
          }}
          title={t('dock.popoutPane')}
          aria-label={`${t('dock.popoutPane')} ${title}`}
          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
        >
          <PictureInPicture2 className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() =>
            useUIStore.getState().moveViewToZone(item.key, 'right-sidebar')
          }
          title={t('dock.dockBackRight')}
          aria-label={`${t('dock.dockBackRight')} ${title}`}
          className="flex h-6 w-6 items-center justify-center rounded text-brand hover:bg-brand-soft"
        >
          <PanelRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}
