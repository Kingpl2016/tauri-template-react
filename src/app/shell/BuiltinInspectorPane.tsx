import { useEffect, useState } from 'react'
import { Layers, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { WorkspaceSelection } from '@/core/plugin-api'
import { pluginStateChannel, usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'

export function BuiltinInspectorPane() {
  const { t } = useTranslation()
  const leftCount = usePluginStore(state => state.slots['left-sidebar'].length)
  const mainCount = usePluginStore(state => state.slots['main-content'].length)
  const rightCount = usePluginStore(
    state => state.slots['right-sidebar'].length
  )
  const rightPagesCount = usePluginStore(
    state => state.pages['right-sidebar'].length
  )
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const rightDockMode = useUIStore(state => state.rightDockMode)
  const rightDockPanesCount = useUIStore(state => state.rightDockPanes.length)
  const [selection, setSelection] = useState<WorkspaceSelection | null>(
    () =>
      pluginStateChannel.get<WorkspaceSelection>(
        'shared:workspace:selection'
      ) ?? null
  )

  useEffect(() => {
    return pluginStateChannel.subscribe<WorkspaceSelection>(
      'shared:workspace:selection',
      value => setSelection(value ?? null),
      { immediate: true }
    )
  }, [])

  const slotRows = [
    { name: 'left-sidebar', count: leftCount },
    { name: 'main-content', count: mainCount },
    { name: 'right-sidebar', count: rightCount + rightPagesCount },
  ]

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3">
      {selection && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('inspector.selectionContext')}
          </div>
          <div className="rounded-lg border border-brand/30 bg-brand-soft/40 px-2.5 py-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="h-3 w-3 text-brand" />
                {selection.label ?? selection.id}
              </span>
              <span className="rounded bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-brand">
                {selection.kind}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>{t('inspector.dockSummary')}</span>
          <span className="font-mono text-[10px] uppercase text-brand">
            {rightDockMode} · {rightDockPanesCount || 1}
          </span>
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
