import { useEffect, useState } from 'react'
import { Terminal, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { pluginEventBus, usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'

interface OutputEntry {
  id: number
  timestamp: string
  channel: string
  message: string
}

let entrySeq = 0

function formatTime(): string {
  const now = new Date()
  return now.toTimeString().slice(0, 8)
}

function safeStringify(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function BuiltinOutputPane() {
  const { t } = useTranslation()
  const records = usePluginStore(state => state.records)
  const activePresetId = useUIStore(state => state.activeLayoutPresetId)
  const bottomPanelAlignment = useUIStore(state => state.bottomPanelAlignment)
  const [entries, setEntries] = useState<OutputEntry[]>(() => [
    {
      id: ++entrySeq,
      timestamp: formatTime(),
      channel: 'workbench',
      message: 'Workbench layout initialized',
    },
  ])

  useEffect(() => {
    return pluginEventBus.onAny((eventName, payload) => {
      setEntries(prev =>
        [
          ...prev,
          {
            id: ++entrySeq,
            timestamp: formatTime(),
            channel: eventName,
            message: safeStringify(payload),
          },
        ].slice(-100)
      )
    })
  }, [])

  const pluginList = Object.values(records)
  const activeCount = pluginList.filter(p => p.status === 'active').length

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas/50 text-xs">
      <div className="flex shrink-0 items-center justify-between border-b border-border/50 px-3 py-1.5 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <Terminal className="h-3 w-3 text-brand" />
            {t('bottomPanel.outputTitle')}
          </span>
          <span className="tabular-nums">
            {t('bottomPanel.activePlugins', {
              active: activeCount,
              total: pluginList.length,
            })}
          </span>
          <span className="hidden font-mono text-[10px] sm:inline">
            preset={activePresetId} · align={bottomPanelAlignment}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setEntries([])}
          title={t('bottomPanel.clearOutput')}
          aria-label={t('bottomPanel.clearOutput')}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2 font-mono text-[11px]">
        {entries.length === 0 ? (
          <div className="text-muted-foreground/70">
            {t('bottomPanel.emptyOutput')}
          </div>
        ) : (
          entries.map(entry => (
            <div
              key={entry.id}
              className="cv-auto flex items-start gap-2 leading-relaxed"
            >
              <span className="shrink-0 text-muted-foreground/60">
                [{entry.timestamp}]
              </span>
              <span className="shrink-0 text-brand">[{entry.channel}]</span>
              <span className="min-w-0 break-all text-foreground/90">
                {entry.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
