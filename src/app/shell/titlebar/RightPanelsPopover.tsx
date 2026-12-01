import { useState } from 'react'
import {
  AppWindow,
  Check,
  ChevronDown,
  Columns2,
  ListCollapse,
  PanelRight,
  Puzzle,
  Rows2,
  X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import type { RightDockMode } from '@/core/plugin-api'
import { togglePluginWindow, usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import { buildAllDockItems, useZoneCatalog } from '../view-routing'
import { MovedPanelRow, RightPanelItemRow } from './RightPanelRows'

const RIGHT_PANEL_MODES: readonly {
  mode: RightDockMode
  labelKey: string
  shortKey: string
  icon: typeof AppWindow
}[] = [
  {
    mode: 'tabs',
    labelKey: 'dock.mode.tabs',
    shortKey: 'dock.modeShort.tabs',
    icon: AppWindow,
  },
  {
    mode: 'split',
    labelKey: 'dock.mode.split',
    shortKey: 'dock.modeShort.split',
    icon: Rows2,
  },
  {
    mode: 'columns',
    labelKey: 'dock.mode.columns',
    shortKey: 'dock.modeShort.columns',
    icon: Columns2,
  },
  {
    mode: 'stack',
    labelKey: 'dock.mode.stack',
    shortKey: 'dock.modeShort.stack',
    icon: ListCollapse,
  },
] as const

export function RightPanelsPopover() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const rightCatalog = useZoneCatalog('right-sidebar')
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const bottomPages = usePluginStore(state => state.pages['bottom-panel'])
  const pluginWindows = usePluginStore(state => state.windows)
  const floatingWindows = useUIStore(state => state.floatingWindows)
  const viewLocations = useUIStore(state => state.viewLocations)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockPanes = useUIStore(state => state.rightDockPanes)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const floatingModalPageKeys = useUIStore(state => state.floatingModalPageKeys)
  const focusMode = useUIStore(state => state.focusMode)

  const openRightKeys = new Set(
    rightSidebarVisible && !focusMode
      ? rightDockPanes.map(pane => pane.pageKey)
      : []
  )
  const checkedCount = rightCatalog.filter(item =>
    openRightKeys.has(item.key)
  ).length

  const instanceCounts = new Map<string, number>()
  for (const pane of rightDockPanes) {
    instanceCounts.set(
      pane.pageKey,
      (instanceCounts.get(pane.pageKey) ?? 0) + 1
    )
  }

  const movedAwayItems = buildAllDockItems(
    rightPages,
    bottomPages,
    viewLocations
  ).filter(
    item =>
      item.currentZone !== 'right-sidebar' &&
      (item.defaultZone === 'right-sidebar' || Boolean(viewLocations[item.key]))
  )

  const activeModeSpec =
    RIGHT_PANEL_MODES.find(item => item.mode === rightDockMode) ??
    RIGHT_PANEL_MODES[0]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-no-drag="true"
          data-testid="right-panels-trigger"
          aria-label={t('panels.customizeTitle')}
          title={t('panels.customizeTitle')}
          className={cn(
            'h-7 gap-1.5 rounded-md px-2 text-xs text-foreground/75 hover:text-foreground',
            (open || checkedCount > 0) && 'bg-brand-soft text-brand'
          )}
        >
          <PanelRight className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('panels.triggerLabel')}</span>
          {checkedCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-brand-foreground tabular-nums">
              {checkedCount}
            </span>
          )}
          <ChevronDown className="h-3 w-3 opacity-70" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        className="max-h-[80vh] w-84 space-y-3 overflow-y-auto p-3 text-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-foreground">
            {t('layout.rightPanelsTitle')}
          </span>
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={() => useUIStore.getState().closeAllRightPanes()}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <X className="h-3 w-3" />
              <span>{t('panels.closeAll')}</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{t('layout.rightDockMode')}</span>
            {activeModeSpec && (
              <span className="font-medium text-brand">
                {t(activeModeSpec.labelKey)}
              </span>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label={t('layout.rightDockMode')}
            className="grid grid-cols-4 gap-1 rounded-lg border border-border/70 bg-muted/50 p-1"
          >
            {RIGHT_PANEL_MODES.map(
              ({ mode, labelKey, shortKey, icon: Icon }) => {
                const active = rightDockMode === mode
                const fullLabel = t(labelKey)
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={fullLabel}
                    aria-label={fullLabel}
                    onClick={() => useUIStore.getState().setRightDockMode(mode)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-[10px] transition-colors',
                      active
                        ? 'bg-canvas font-medium text-brand shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{t(shortKey)}</span>
                  </button>
                )
              }
            )}
          </div>
        </div>

        {rightCatalog.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 px-2.5 py-2 text-[11px] text-muted-foreground">
            {t('layout.noRightPanels')}
          </div>
        ) : (
          <div className="space-y-1.5">
            {rightCatalog.map(item => (
              <RightPanelItemRow
                key={item.key}
                item={item}
                checked={openRightKeys.has(item.key)}
                isFloating={floatingModalPageKeys.includes(item.key)}
                instanceCount={instanceCounts.get(item.key) ?? 0}
                onClosePopover={() => setOpen(false)}
              />
            ))}
          </div>
        )}

        {movedAwayItems.length > 0 && (
          <>
            <div className="h-px bg-border/60" />
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t('panels.movedElsewhere')}
              </div>
              {movedAwayItems.map(item => (
                <MovedPanelRow
                  key={item.key}
                  item={item}
                  onClosePopover={() => setOpen(false)}
                />
              ))}
            </div>
          </>
        )}

        {pluginWindows.length > 0 && (
          <>
            <div className="h-px bg-border/60" />
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t('panels.floatingWindows')}
              </div>
              {pluginWindows.map(win => {
                const Icon = win.icon ?? Puzzle
                const isOpen = floatingWindows.some(w => w.key === win.key)
                const title = resolvePluginText(
                  t,
                  win.pluginId,
                  win.titleKey,
                  win.title
                )
                return (
                  <button
                    key={win.key}
                    type="button"
                    onClick={() => togglePluginWindow(win.key)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-start transition-colors',
                      isOpen
                        ? 'border-brand/30 bg-brand-soft/60 text-foreground'
                        : 'border-border/60 bg-canvas/50 text-foreground hover:bg-accent/50'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                      <span className="truncate font-medium">{title}</span>
                    </span>
                    {isOpen && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-brand" />
                    )}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
