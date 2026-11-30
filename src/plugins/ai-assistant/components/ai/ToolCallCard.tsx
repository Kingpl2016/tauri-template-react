import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/shared/lib/utils'
import type { AiToolCallRecord } from '../../types'

const SOURCE_LABEL_KEY: Record<AiToolCallRecord['source'], string> = {
  app: 'tools.sources.app',
  skill: 'tools.sources.skill',
  service: 'tools.sources.service',
  mcp: 'tools.sources.mcp',
}

function formatJson(value: unknown): string {
  if (value === undefined) return ''
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function ToolCallCard({ record }: { record: AiToolCallRecord }) {
  const { t } = usePluginTranslation('ai-assistant')
  const [expanded, setExpanded] = useState(false)

  const statusIcon = (() => {
    switch (record.status) {
      case 'running':
        return <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
      case 'pending-approval':
        return <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
      case 'completed':
        return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
      case 'denied':
      case 'error':
        return <XCircle className="h-3.5 w-3.5 text-destructive" />
    }
  })()

  return (
    <div
      className={cn(
        'rounded-lg border border-border/70 bg-background/60 text-xs overflow-hidden',
        record.status === 'pending-approval' && 'border-amber-500/40'
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-foreground/5"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {statusIcon}
          <span className="truncate font-medium text-foreground">
            {record.displayName ?? record.toolName}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
            <Wrench className="mr-0.5 h-2.5 w-2.5" />
            {t(SOURCE_LABEL_KEY[record.source])}
          </Badge>
          {expanded ? (
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="space-y-1.5 border-t border-border/50 bg-muted/30 p-2 text-[11px]">
          <div className="font-mono text-[10px] text-muted-foreground">
            tool: {record.toolName}
          </div>
          {record.input !== undefined && (
            <div>
              <div className="mb-0.5 text-[10px] font-medium text-muted-foreground">
                {t('tools.input')}
              </div>
              <pre className="max-h-32 overflow-auto rounded bg-background/80 p-1.5 font-mono text-[10px]">
                {formatJson(record.input)}
              </pre>
            </div>
          )}
          {record.output !== undefined && (
            <div>
              <div className="mb-0.5 text-[10px] font-medium text-muted-foreground">
                {t('tools.output')}
              </div>
              <pre className="max-h-40 overflow-auto rounded bg-background/80 p-1.5 font-mono text-[10px]">
                {formatJson(record.output)}
              </pre>
            </div>
          )}
          {record.error && (
            <div className="rounded bg-destructive/10 px-2 py-1 text-destructive">
              {record.error}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
