import { startTransition, useState } from 'react'
import { ChevronDown, LayoutPanelLeft, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  ActivityBarPosition,
  BottomPanelAlignment,
  LeftNavMode,
  PrimarySideBarPosition,
} from '@/core/plugin-api'
import { useUIStore, type CanvasStyle } from '@/core/store/ui-store'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  SegmentedRadioGroup,
  type SegmentedOption,
} from '@/shared/components/SegmentedRadioGroup'
import { cn } from '@/shared/lib/utils'
import { LayoutPresetSection } from './LayoutPresetSection'

function LayoutOptionRow<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (next: T) => void
  disabled?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2',
        disabled && 'pointer-events-none opacity-45'
      )}
    >
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <SegmentedRadioGroup
        ariaLabel={label}
        value={value}
        options={options}
        disabled={disabled}
        onChange={onChange}
        className="rounded-md"
        itemClassName="rounded px-1.5 py-0.5 text-[11px]"
      />
    </div>
  )
}

export function WorkspaceLayoutPopover() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const leftNavMode = useUIStore(state => state.leftNavMode)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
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

  const hasMovedViews = Object.keys(viewLocations).length > 0

  const leftNavModeOptions: readonly SegmentedOption<LeftNavMode>[] = [
    { value: 'dual', label: t('layout.leftNavMode.dual') },
    { value: 'tree', label: t('layout.leftNavMode.tree') },
    { value: 'compact', label: t('layout.leftNavMode.compact') },
  ]

  const activityOptions: readonly SegmentedOption<ActivityBarPosition>[] = [
    { value: 'side', label: t('layout.activityBar.side') },
    { value: 'top', label: t('layout.activityBar.top') },
    { value: 'hidden', label: t('layout.activityBar.hidden') },
  ]

  const primaryPosOptions: readonly SegmentedOption<PrimarySideBarPosition>[] =
    [
      { value: 'left', label: t('layout.position.left') },
      { value: 'right', label: t('layout.position.right') },
    ]

  const bottomAlignOptions: readonly SegmentedOption<BottomPanelAlignment>[] = [
    { value: 'center', label: t('layout.alignment.center') },
    { value: 'justify', label: t('layout.alignment.justify') },
    { value: 'left', label: t('layout.alignment.left') },
    { value: 'right', label: t('layout.alignment.right') },
  ]

  const canvasStyleOptions: readonly SegmentedOption<CanvasStyle>[] = [
    {
      value: 'floating',
      label: t('preferences.appearance.canvasStyle.floating'),
    },
    { value: 'flush', label: t('preferences.appearance.canvasStyle.flush') },
  ]

  const visibilityToggles = [
    {
      id: 'primary-sidebar',
      label: t('layout.primarySidebar'),
      checked: leftSidebarVisible && !focusMode,
      onToggle: () => useUIStore.getState().toggleLeftSidebar(),
    },
    {
      id: 'right-sidebar',
      label: t('layout.secondarySidebar'),
      checked: rightSidebarVisible && !focusMode,
      onToggle: () => useUIStore.getState().toggleRightSidebar(),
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
            open && 'bg-brand-soft text-brand'
          )}
        >
          <LayoutPanelLeft className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('layout.triggerLabel')}</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        className="max-h-[82vh] w-84 space-y-3 overflow-y-auto p-3 text-xs"
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {t('layout.customizeSection')}
            </span>
            <button
              type="button"
              onClick={() =>
                startTransition(() =>
                  useUIStore.getState().resetWorkbenchLayout()
                )
              }
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('layout.reset')}</span>
            </button>
          </div>

          <LayoutPresetSection
            activeLayoutPresetId={activeLayoutPresetId}
            customLayoutPresets={customLayoutPresets}
          />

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

          <LayoutOptionRow
            label={t('layout.leftNavMode')}
            value={leftNavMode}
            options={leftNavModeOptions}
            onChange={mode =>
              startTransition(() => useUIStore.getState().setLeftNavMode(mode))
            }
          />

          <LayoutOptionRow
            label={t('layout.activityBarLabel')}
            value={activityBarPosition}
            options={activityOptions}
            disabled={leftNavMode !== 'dual'}
            onChange={pos =>
              startTransition(() =>
                useUIStore.getState().setActivityBarPosition(pos)
              )
            }
          />

          <LayoutOptionRow
            label={t('layout.primarySideBarPosition')}
            value={primarySideBarPosition}
            options={primaryPosOptions}
            onChange={pos =>
              startTransition(() =>
                useUIStore.getState().setPrimarySideBarPosition(pos)
              )
            }
          />

          <LayoutOptionRow
            label={t('layout.bottomPanelAlignment')}
            value={bottomPanelAlignment}
            options={bottomAlignOptions}
            onChange={align =>
              startTransition(() =>
                useUIStore.getState().setBottomPanelAlignment(align)
              )
            }
          />

          <LayoutOptionRow
            label={t('preferences.appearance.canvasStyle')}
            value={canvasStyle}
            options={canvasStyleOptions}
            onChange={style =>
              startTransition(() => useUIStore.getState().setCanvasStyle(style))
            }
          />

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
