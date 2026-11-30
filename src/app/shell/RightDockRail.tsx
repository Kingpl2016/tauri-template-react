import { AppWindow, Layers, ListCollapse, Puzzle, Rows2 } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { RightDockMode } from '@/core/plugin-api'
import { resolvePluginText } from '@/core/i18n'
import { usePluginStore } from '@/core/plugin-runtime'
import { BUILTIN_INSPECTOR_PAGE_KEY, useUIStore } from '@/core/store/ui-store'
import { APP_SHELL_CONFIG } from '@/app/app.config'
import { cn } from '@/shared/lib/utils'

const MODE_BUTTONS: readonly {
  mode: RightDockMode
  labelKey: string
  icon: typeof AppWindow
}[] = [
  { mode: 'tabs', labelKey: 'dock.mode.tabs', icon: AppWindow },
  { mode: 'split', labelKey: 'dock.mode.split', icon: Rows2 },
  { mode: 'stack', labelKey: 'dock.mode.stack', icon: ListCollapse },
] as const

export function RightDockRail({ className }: { className?: string }) {
  const { t } = useTranslation()
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const rightDockPanes = useUIStore(state => state.rightDockPanes)
  const rightDockActiveInstanceId = useUIStore(
    state => state.rightDockActiveInstanceId
  )

  const items = [
    ...rightPages.map(page => ({
      key: page.key,
      label: resolvePluginText(t, page.pluginId, page.titleKey, page.title),
      icon: page.icon ?? Puzzle,
      allowMultiple: page.allowMultiple,
    })),
    ...(APP_SHELL_CONFIG.layout.enableBuiltinInspector
      ? [
          {
            key: BUILTIN_INSPECTOR_PAGE_KEY,
            label: t('inspector.title'),
            icon: Layers,
            allowMultiple: false,
          },
        ]
      : []),
  ]

  if (items.length === 0) {
    return null
  }

  const handleClickItem = (
    event: MouseEvent<HTMLButtonElement>,
    pageKey: string,
    allowMultiple: boolean
  ) => {
    const ui = useUIStore.getState()
    const matches = ui.rightDockPanes.filter(p => p.pageKey === pageKey)

    // Ctrl/Cmd + Click appends pane into vertical split (or duplicates if allowMultiple)
    if (event.ctrlKey || event.metaKey) {
      ui.openRightPane(pageKey, {
        split: true,
        duplicate: allowMultiple && matches.length > 0,
      })
      return
    }

    if (ui.rightDockMode === 'tabs') {
      const isCurrentlyActive =
        ui.rightSidebarVisible &&
        matches.some(p => p.instanceId === ui.rightDockActiveInstanceId)
      if (isCurrentlyActive) {
        ui.setRightSidebarVisible(false)
        return
      }
      ui.openRightPane(pageKey)
      return
    }

    // In split / stack mode: toggle pane membership (or collapse sidebar if it's the last open pane)
    if (ui.rightSidebarVisible && matches.length > 0) {
      if (ui.rightDockPanes.length > 1) {
        const last = matches[matches.length - 1]
        if (last) ui.closeRightPane(last.instanceId)
      } else {
        ui.setRightSidebarVisible(false)
      }
      return
    }

    ui.openRightPane(pageKey, { split: ui.rightDockMode === 'split' })
  }

  return (
    <aside
      aria-label={t('dock.railAriaLabel')}
      className={cn(
        'flex h-full w-9 shrink-0 flex-col items-center justify-between border-l border-border/60 bg-shell py-2',
        className
      )}
    >
      <div className="flex flex-col items-center gap-1.5">
        {items.map(item => {
          const Icon = item.icon
          const count = rightDockPanes.filter(
            p => p.pageKey === item.key
          ).length
          const isOpen = rightSidebarVisible && count > 0
          const isFocused =
            isOpen &&
            (rightDockMode !== 'tabs' ||
              rightDockPanes.some(
                p =>
                  p.pageKey === item.key &&
                  p.instanceId === rightDockActiveInstanceId
              ))

          return (
            <button
              key={item.key}
              type="button"
              onClick={e => handleClickItem(e, item.key, item.allowMultiple)}
              title={`${item.label} (${t('dock.ctrlClickSplitHint')})`}
              aria-label={item.label}
              aria-pressed={isFocused}
              className={cn(
                'relative flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
                isFocused
                  ? 'bg-brand-soft text-brand'
                  : isOpen
                    ? 'bg-foreground/6 text-foreground'
                    : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
              )}
            >
              {isFocused && (
                <span className="absolute -right-1 top-1.5 bottom-1.5 w-0.5 rounded-l-full bg-brand" />
              )}
              <Icon className="h-3.5 w-3.5" />
              {count > 1 && (
                <span className="absolute -top-0.5 -left-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-brand px-0.5 text-[9px] font-semibold text-brand-foreground">
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-col items-center gap-1 border-t border-border/60 pt-2">
        {MODE_BUTTONS.map(({ mode, labelKey, icon: Icon }) => {
          const isActive = rightDockMode === mode
          const label = t(labelKey)
          return (
            <button
              key={mode}
              type="button"
              onClick={() => {
                const ui = useUIStore.getState()
                ui.setRightDockMode(mode)
                if (!ui.rightSidebarVisible) {
                  ui.setRightSidebarVisible(true)
                }
              }}
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-md transition-colors',
                isActive
                  ? 'bg-brand-soft text-brand'
                  : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          )
        })}
      </div>
    </aside>
  )
}
