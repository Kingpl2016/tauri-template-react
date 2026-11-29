import { Layers, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { PluginPageHost } from './PluginPageHost'

interface RightSideBarProps {
  children?: React.ReactNode
  className?: string
}

function RightSidebarInspectorFallback() {
  const { t } = useTranslation()
  const leftCount = usePluginStore(state => state.slots['left-sidebar'].length)
  const mainCount = usePluginStore(state => state.slots['main-content'].length)
  const rightCount = usePluginStore(
    state => state.slots['right-sidebar'].length
  )
  const canvasStyle = useUIStore(state => state.canvasStyle)

  const slotRows = [
    { name: 'left-sidebar', count: leftCount },
    { name: 'main-content', count: mainCount },
    { name: 'right-sidebar', count: rightCount },
  ]

  return (
    <div className="flex flex-1 flex-col gap-4 p-3">
      <div className="flex items-center justify-between border-b border-border/60 pb-2">
        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('inspector.title')}
        </span>
        <button
          type="button"
          onClick={() => useUIStore.getState().setRightSidebarVisible(false)}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          title={t('titlebar.hideRightSidebar')}
          aria-label={t('titlebar.hideRightSidebar')}
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('inspector.activeSlots')}
        </div>
        {slotRows.map(row => (
          <div
            key={row.name}
            className="flex items-center justify-between rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs"
          >
            <span className="font-mono text-[11px] text-foreground/90">
              {row.name}
            </span>
            <span className="tabular-nums text-[11px] text-muted-foreground">
              {row.count > 0
                ? t('inspector.slotCount', { count: row.count })
                : t('inspector.slotEmpty')}
            </span>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('preferences.appearance.canvasStyle')}
        </div>
        <button
          type="button"
          onClick={() => useUIStore.getState().toggleCanvasStyle()}
          className="flex w-full items-center justify-between rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-xs text-foreground transition-colors hover:bg-accent/60"
        >
          <span className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-brand" />
            {canvasStyle === 'floating'
              ? t('preferences.appearance.canvasStyle.floating')
              : t('preferences.appearance.canvasStyle.flush')}
          </span>
          <span className="text-[11px] text-brand">
            {t('inspector.switch')}
          </span>
        </button>
      </div>
    </div>
  )
}

export function RightSideBar({ children, className }: RightSideBarProps) {
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const isFloating = canvasStyle === 'floating' && !focusMode

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden bg-shell',
        isFloating ? 'p-1.5 pt-1 pl-0.5' : 'border-l border-border/60',
        className
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto',
          isFloating &&
            'rounded-xl border border-border/70 bg-canvas/75 shadow-2xs'
        )}
      >
        {children ?? (
          <PluginPageHost
            target="right-sidebar"
            slotFallback={<RightSidebarInspectorFallback />}
          />
        )}
      </div>
    </div>
  )
}
