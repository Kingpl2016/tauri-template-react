import { useState } from 'react'
import { Brain, ChevronDown, ChevronRight } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { cn } from '@/shared/lib/utils'

interface ReasoningProps {
  content: string
  isStreaming: boolean
  hasAnswer: boolean
  durationMs?: number
}

export function Reasoning({
  content,
  isStreaming,
  hasAnswer,
  durationMs,
}: ReasoningProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const [userExpanded, setUserExpanded] = useState<{
    forStreaming: boolean
    expanded: boolean
  } | null>(null)

  if (!content.trim()) return null

  const autoOpen = isStreaming && !hasAnswer
  const activeOverride =
    userExpanded && userExpanded.forStreaming === isStreaming
      ? userExpanded.expanded
      : null
  const isOpen = activeOverride ?? autoOpen

  const secondsText =
    durationMs && durationMs > 0 ? (durationMs / 1000).toFixed(1) : undefined

  return (
    <div className="rounded-lg border border-border/70 bg-background/60 text-xs overflow-hidden">
      <button
        type="button"
        onClick={() =>
          setUserExpanded({ forStreaming: isStreaming, expanded: !isOpen })
        }
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Brain
            className={cn(
              'h-3.5 w-3.5 text-brand',
              autoOpen && 'animate-pulse'
            )}
          />
          <span>
            {autoOpen
              ? t('reasoning.thinking')
              : secondsText
                ? t('reasoning.thoughtFor', { seconds: secondsText })
                : t('reasoning.title')}
          </span>
        </span>
        {isOpen ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
        )}
      </button>

      {isOpen && (
        <div className="border-t border-border/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">
          <div className="border-l-2 border-brand/40 pl-2.5">{content}</div>
        </div>
      )}
    </div>
  )
}
