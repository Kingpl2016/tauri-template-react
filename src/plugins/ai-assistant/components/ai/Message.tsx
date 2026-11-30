import { useState } from 'react'
import { AlertCircle, Check, Copy, RotateCcw, Sparkles } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import type {
  AiMessage,
  ApprovalDecision,
  PendingApprovalRequest,
} from '../../types'
import { ConfirmationCard } from './ConfirmationCard'
import { MarkdownRenderer } from './MarkdownRenderer'
import { Reasoning } from './Reasoning'
import { ToolCallCard } from './ToolCallCard'

interface MessageProps {
  message: AiMessage
  modelLabel?: string
  isLastAssistant: boolean
  pendingApprovals: readonly PendingApprovalRequest[]
  onResolveApproval: (toolCallId: string, decision: ApprovalDecision) => void
  onRegenerate: () => void
  onApplyCode?: (code: string, language?: string) => void
}

export function Message({
  message,
  modelLabel,
  isLastAssistant,
  pendingApprovals,
  onResolveApproval,
  onRegenerate,
  onApplyCode,
}: MessageProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!message.content) return
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // Ignore clipboard failure
    }
  }

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        <div className="max-w-[92%] rounded-2xl rounded-tr-sm border border-border/50 bg-secondary/85 px-3 py-2 text-xs leading-relaxed text-secondary-foreground whitespace-pre-wrap break-words shadow-2xs">
          {message.content}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          {message.contextChips?.map(chip => (
            <Badge
              key={chip.id}
              variant="outline"
              className="h-4 border-brand/30 bg-brand-soft/50 px-1.5 text-[10px] text-brand"
            >
              @{chip.title}
            </Badge>
          ))}
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={t('message.copyQuestion')}
            className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground"
          >
            {copied ? (
              <Check className="h-2.5 w-2.5 text-emerald-500" />
            ) : (
              <Copy className="h-2.5 w-2.5" />
            )}
          </button>
        </div>
      </div>
    )
  }

  const isStreaming = message.status === 'streaming'
  const hasAnswer = message.content.trim().length > 0
  const toolCalls = message.toolCalls ?? []

  return (
    <div className="group min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex min-w-0 items-center gap-1.5 font-medium">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <Sparkles className="h-2.5 w-2.5" />
          </span>
          <span className="text-foreground">{t('message.assistantName')}</span>
          {modelLabel && (
            <span className="truncate rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground">
              {modelLabel}
            </span>
          )}
        </div>
        {isStreaming && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-brand">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
            {t('message.streaming')}
          </span>
        )}
      </div>

      {message.reasoning && (
        <Reasoning
          content={message.reasoning}
          isStreaming={isStreaming}
          hasAnswer={hasAnswer}
          durationMs={message.reasoningDurationMs}
        />
      )}

      {toolCalls.length > 0 && (
        <div className="space-y-1.5">
          {toolCalls.map(tc => {
            const pending = pendingApprovals.find(p => p.toolCallId === tc.id)
            if (tc.status === 'pending-approval' && pending) {
              return (
                <ConfirmationCard
                  key={tc.id}
                  request={pending}
                  onResolve={onResolveApproval}
                />
              )
            }
            return <ToolCallCard key={tc.id} record={tc} />
          })}
        </div>
      )}

      {hasAnswer && (
        <div className="min-w-0">
          <MarkdownRenderer
            content={message.content}
            onApplyCode={onApplyCode}
          />
          {isStreaming && (
            <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-brand align-middle" />
          )}
        </div>
      )}

      {message.status === 'aborted' && (
        <div className="text-[11px] text-muted-foreground italic">
          {t('message.aborted')}
        </div>
      )}

      {message.error && (
        <div className="flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[11px] text-destructive">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words">{message.error}</span>
        </div>
      )}

      {!isStreaming && (hasAnswer || message.error) && (
        <div className="flex items-center justify-between pt-0.5 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100">
            {hasAnswer && (
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-foreground/8 hover:text-foreground"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copied ? t('message.copied') : t('message.copy')}</span>
              </button>
            )}
            {isLastAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-foreground/8 hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t('message.regenerate')}</span>
              </button>
            )}
          </div>
          {message.usage?.totalTokens !== undefined && (
            <span className="tabular-nums opacity-70">
              {message.usage.totalTokens} tokens
            </span>
          )}
        </div>
      )}
    </div>
  )
}
