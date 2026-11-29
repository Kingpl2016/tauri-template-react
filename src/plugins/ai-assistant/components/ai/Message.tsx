import { useState } from 'react'
import { AlertCircle, Check, Copy, RotateCcw, Sparkles } from 'lucide-react'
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
  isLastAssistant: boolean
  pendingApprovals: readonly PendingApprovalRequest[]
  onResolveApproval: (toolCallId: string, decision: ApprovalDecision) => void
  onRegenerate: () => void
  onApplyCode?: (code: string, language?: string) => void
}

export function Message({
  message,
  isLastAssistant,
  pendingApprovals,
  onResolveApproval,
  onRegenerate,
  onApplyCode,
}: MessageProps) {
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
      <div className="flex flex-col items-end gap-1">
        <div className="max-w-[90%] rounded-2xl bg-secondary px-3 py-2 text-xs leading-relaxed text-secondary-foreground whitespace-pre-wrap break-words">
          {message.content}
        </div>
        {message.contextChips && message.contextChips.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1">
            {message.contextChips.map(chip => (
              <Badge
                key={chip.id}
                variant="outline"
                className="h-4 border-brand/30 bg-brand-soft/50 px-1.5 text-[10px] text-brand"
              >
                @{chip.title}
              </Badge>
            ))}
          </div>
        )}
      </div>
    )
  }

  const isStreaming = message.status === 'streaming'
  const hasAnswer = message.content.trim().length > 0
  const toolCalls = message.toolCalls ?? []

  return (
    <div className="group space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-foreground">
          <Sparkles className="h-2.5 w-2.5" />
        </span>
        <span className="text-foreground">AI 副驾</span>
        {isStreaming && <span className="text-[10px] text-brand">生成中…</span>}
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
        <MarkdownRenderer content={message.content} onApplyCode={onApplyCode} />
      )}

      {message.status === 'aborted' && (
        <div className="text-[11px] text-muted-foreground italic">
          已停止生成
        </div>
      )}

      {message.error && (
        <div className="flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="break-words">{message.error}</span>
        </div>
      )}

      {!isStreaming && (hasAnswer || message.error) && (
        <div className="flex items-center justify-between pt-0.5 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100">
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
                <span>{copied ? '已复制' : '复制'}</span>
              </button>
            )}
            {isLastAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-foreground/8 hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重新生成</span>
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
