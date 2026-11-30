import { useState } from 'react'
import {
  AppWindow,
  Check,
  ChevronDown,
  LayoutPanelLeft,
  ListCollapse,
  Plus,
  Puzzle,
  RotateCcw,
  Rows2,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  ActivityBarPosition,
  BottomPanelAlignment,
  LeftNavMode,
  PrimarySideBarPosition,
  RightDockMode,
} from '@/core/plugin-api'
import { BUILTIN_LAYOUT_PRESETS } from '@/core/layout/layout-presets'
import { resolvePluginText } from '@/core/i18n'
import { useUIStore } from '@/core/store/ui-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import { useZoneCatalog } from '../view-routing'

const DOCK_MODE_OPTIONS: readonly {
  mode: RightDockMode
  labelKey: string
  icon: typeof AppWindow
}[] = [
  { mode: 'tabs', labelKey: 'dock.mode.tabs', icon: AppWindow },
  { mode: 'split', labelKey: 'dock.mode.split', icon: Rows2 },
  { mode: 'stack', labelKey: 'dock.mode.stack', icon: ListCollapse },
] as const

export function WorkspaceLayoutPopover() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [savingPreset, setSavingPreset] = useState(false)
  const [presetName, setPresetName] = useState('')

  const rightCatalog = useZoneCatalog('right-sidebar')
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockPanes = useUIStore(state => state.rightDockPanes)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const leftNavMode = useUIStore(state => state.leftNavMode)
  const bottomPanelVisible = useUIStore(state => state.bottomPanelVisible)
  const statusBarVisible = useUIStore(state => state.statusBarVisible)
  const commandCenterVisible = useUIStore(state => state.commandCenterVisible)
  const activityBarPosition = useUIStore(state => state.activityBarPosition)
  const primarySideBarPosition = useUIStore(
    state => state.primarySideBarPosition
  )
  const bottomPanelAlignment = useUIStore(state => state.bottomPanelAlignment)
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const activeLayoutPresetId = useUIStore(state => state.activeLayoutPresetId)
  const customLayoutPresets = useUIStore(state => state.customLayoutPresets)
  const viewLocations = useUIStore(state => state.viewLocations)
  const focusMode = useUIStore(state => state.focusMode)

  const openRightKeys = new Set(
    rightSidebarVisible && !focusMode
      ? rightDockPanes.map(pane => pane.pageKey)
      : []
  )
  const checkedCount = rightCatalog.filter(item =>
    openRightKeys.has(item.key)
  ).length
  const hasMovedViews = Object.keys(viewLocations).length > 0

  const handleSavePreset = () => {
    const trimmed = presetName.trim()
    if (!trimmed) return
    useUIStore.getState().saveCustomLayoutPreset(trimmed)
    setPresetName('')
    setSavingPreset(false)
  }

  const leftNavModeOptions: readonly {
    value: LeftNavMode
    label: string
  }[] = [
    { value: 'dual', label: t('layout.leftNavMode.dual') },
    { value: 'tree', label: t('layout.leftNavMode.tree') },
    { value: 'compact', label: t('layout.leftNavMode.compact') },
  ]

  const activityOptions: readonly {
    value: ActivityBarPosition
    label: string
  }[] = [
    { value: 'side', label: t('layout.activityBar.side') },
    { value: 'top', label: t('layout.activityBar.top') },
    { value: 'hidden', label: t('layout.activityBar.hidden') },
  ]

  const primaryPosOptions: readonly {
    value: PrimarySideBarPosition
    label: string
  }[] = [
    { value: 'left', label: t('layout.position.left') },
    { value: 'right', label: t('layout.position.right') },
  ]

  const bottomAlignOptions: readonly {
    value: BottomPanelAlignment
    label: string
  }[] = [
    { value: 'center', label: t('layout.alignment.center') },
    { value: 'justify', label: t('layout.alignment.justify') },
    { value: 'left', label: t('layout.alignment.left') },
    { value: 'right', label: t('layout.alignment.right') },
  ]

  const visibilityToggles = [
    {
      id: 'primary-sidebar',
      label: t('layout.primarySidebar'),
      checked: leftSidebarVisible && !focusMode,
      onToggle: () => useUIStore.getState().toggleLeftSidebar(),
    },
    {
      id: 'bottom-panel',
      label: t('layout.bottomPanel'),
      checked: bottomPanelVisible && !focusMode,
      onToggle: () => useUIStore.getState().toggleBottomPanel(),
    },
    {
      id: 'status-bar',
      label: t('layout.statusBar'),
      checked: statusBarVisible && !focusMode,
      onToggle: () => useUIStore.getState().toggleStatusBar(),
    },
    {
      id: 'command-center',
      label: t('layout.commandCenter'),
      checked: commandCenterVisible,
      onToggle: () => useUIStore.getState().toggleCommandCenter(),
    },
  ]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-no-drag="true"
          data-testid="workspace-layout-trigger"
          aria-label={t('layout.customizeTitle')}
          title={t('layout.customizeTitle')}
          className={cn(
            'h-7 gap-1.5 rounded-md px-2 text-xs text-foreground/75 hover:text-foreground',
            (open || checkedCount > 0) && 'bg-brand-soft text-brand'
          )}
        >
          <LayoutPanelLeft className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('layout.triggerLabel')}</span>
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
        className="w-84 max-h-[82vh] overflow-y-auto p-3 text-xs space-y-3"
      >
        {/* Section 1: Right-side panels multi-select */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {t('layout.rightPanelsTitle')}
            </span>
            <div
              role="radiogroup"
              aria-label={t('layout.rightDockMode')}
              className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5"
            >
              {DOCK_MODE_OPTIONS.map(({ mode, labelKey, icon: Icon }) => {
                const active = rightDockMode === mode
                const label = t(labelKey)
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={label}
                    aria-label={label}
                    onClick={() => useUIStore.getState().setRightDockMode(mode)}
                    className={cn(
                      'flex h-5 w-6 items-center justify-center rounded transition-colors',
                      active
                        ? 'bg-canvas text-brand shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                )
              })}
            </div>
          </div>

          {rightCatalog.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/70 px-2.5 py-2 text-[11px] text-muted-foreground">
              {t('layout.noRightPanels')}
            </div>
          ) : (
            <div className="space-y-1">
              {rightCatalog.map(item => {
                const checked = openRightKeys.has(item.key)
                const Icon = item.icon ?? Puzzle
                const title =
                  item.isBuiltin && item.titleKey
                    ? t(item.titleKey)
                    : resolvePluginText(
                        t,
                        item.pluginId,
                        item.titleKey,
                        item.title
                      )

                return (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={checked}
                    onClick={() =>
                      useUIStore.getState().toggleRightPaneByKey(item.key)
                    }
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-start transition-colors',
                      checked
                        ? 'border-brand/30 bg-brand-soft text-brand'
                        : 'border-border/60 bg-canvas/50 text-foreground hover:bg-accent'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-medium">{title}</span>
                    </span>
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
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="h-px bg-border/60" />

        {/* Section 2: VS Code-style Customize Layout */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {t('layout.customizeSection')}
            </span>
            <button
              type="button"
              onClick={() => useUIStore.getState().resetWorkbenchLayout()}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('layout.reset')}</span>
            </button>
          </div>

          {/* Layout Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{t('layout.presets')}</span>
              <button
                type="button"
                onClick={() => setSavingPreset(prev => !prev)}
                className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] text-brand hover:bg-brand-soft"
              >
                <Plus className="h-3 w-3" />
                <span>{t('layout.savePreset')}</span>
              </button>
            </div>

            {savingPreset && (
              <div className="flex items-center gap-1.5">
                <Input
                  value={presetName}
                  onChange={e => setPresetName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleSavePreset()
                  }}
                  placeholder={t('layout.presetNamePlaceholder')}
                  className="h-7 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={handleSavePreset}
                >
                  {t('common.save')}
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-1">
              {BUILTIN_LAYOUT_PRESETS.map(preset => {
                const active = activeLayoutPresetId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      useUIStore.getState().applyLayoutPreset(preset.id)
                    }
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] transition-colors',
                      active
                        ? 'border-brand/30 bg-brand-soft font-medium text-brand'
                        : 'border-border/70 text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                    )}
                  >
                    {preset.name}
                  </button>
                )
              })}

              {customLayoutPresets.map(preset => {
                const active = activeLayoutPresetId === preset.id
                return (
                  <div
                    key={preset.id}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]',
                      active
                        ? 'border-brand/30 bg-brand-soft font-medium text-brand'
                        : 'border-border/70 text-muted-foreground'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        useUIStore.getState().applyLayoutPreset(preset.id)
                      }
                      className="hover:text-foreground"
                    >
                      {preset.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('common.delete')} ${preset.name}`}
                      onClick={() =>
                        useUIStore
                          .getState()
                          .deleteCustomLayoutPreset(preset.id)
                      }
                      className="opacity-60 hover:text-destructive hover:opacity-100"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Visibility Toggles */}
          <div className="grid grid-cols-2 gap-1.5">
            {visibilityToggles.map(item => (
              <button
                key={item.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={item.checked}
                onClick={item.onToggle}
                className={cn(
                  'flex items-center justify-between rounded-md border px-2 py-1.5 text-[11px] transition-colors',
                  item.checked
                    ? 'border-brand/30 bg-brand-soft font-medium text-brand'
                    : 'border-border/70 text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                )}
              >
                <span className="truncate">{item.label}</span>
                <span className="shrink-0">{item.checked ? '✓' : '○'}</span>
              </button>
            ))}
          </div>

          {/* Left Navigation Mode */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('layout.leftNavMode')}
            </span>
            <div className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5">
              {leftNavModeOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    useUIStore.getState().setLeftNavMode(opt.value)
                  }
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px] transition-colors',
                    leftNavMode === opt.value
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Activity Bar Position */}
          <div
            className={cn(
              'flex items-center justify-between gap-2',
              leftNavMode !== 'dual' && 'pointer-events-none opacity-45'
            )}
          >
            <span className="text-[11px] text-muted-foreground">
              {t('layout.activityBarLabel')}
            </span>
            <div className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5">
              {activityOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={leftNavMode !== 'dual'}
                  onClick={() =>
                    useUIStore.getState().setActivityBarPosition(opt.value)
                  }
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] transition-colors',
                    activityBarPosition === opt.value
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Side Bar Position */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('layout.primarySideBarPosition')}
            </span>
            <div className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5">
              {primaryPosOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    useUIStore.getState().setPrimarySideBarPosition(opt.value)
                  }
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] transition-colors',
                    primarySideBarPosition === opt.value
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Panel Alignment */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('layout.bottomPanelAlignment')}
            </span>
            <div className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5">
              {bottomAlignOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    useUIStore.getState().setBottomPanelAlignment(opt.value)
                  }
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px] transition-colors',
                    bottomPanelAlignment === opt.value
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Style */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('preferences.appearance.canvasStyle')}
            </span>
            <div className="inline-flex rounded-md border border-border/70 bg-muted/50 p-0.5">
              {(['floating', 'flush'] as const).map(style => (
                <button
                  key={style}
                  type="button"
                  onClick={() => useUIStore.getState().setCanvasStyle(style)}
                  className={cn(
                    'rounded px-2 py-0.5 text-[11px] transition-colors',
                    canvasStyle === style
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t(`preferences.appearance.canvasStyle.${style}`)}
                </button>
              ))}
            </div>
          </div>

          {hasMovedViews && (
            <button
              type="button"
              onClick={() => useUIStore.getState().resetViewLocations()}
              className="w-full rounded-md border border-border/70 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {t('layout.resetViewLocations')}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
