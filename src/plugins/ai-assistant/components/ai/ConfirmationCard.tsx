import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ApprovalDecision, PendingApprovalRequest } from '../../types'

interface ConfirmationCardProps {
  request: PendingApprovalRequest
  onResolve: (toolCallId: string, decision: ApprovalDecision) => void
}

export function ConfirmationCard({
  request,
  onResolve,
}: ConfirmationCardProps) {
  let formattedInput = ''
  try {
    formattedInput = JSON.stringify(request.input, null, 2)
  } catch {
    formattedInput = String(request.input ?? '')
  }

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/8 p-3 text-xs space-y-2">
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-semibold text-foreground">需要确认执行操作</div>
          <p className="text-muted-foreground leading-relaxed">
            {request.description}
          </p>
          {formattedInput && formattedInput !== '{}' && (
            <pre className="max-h-28 overflow-auto rounded-md border border-border/60 bg-background/80 p-2 font-mono text-[10px] text-foreground/90">
              {formattedInput}
            </pre>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2.5 text-xs"
          onClick={() => onResolve(request.toolCallId, 'deny')}
        >
          拒绝
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 px-2.5 text-xs"
          onClick={() => onResolve(request.toolCallId, 'allow-session')}
        >
          本会话允许
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-7 px-2.5 text-xs"
          onClick={() => onResolve(request.toolCallId, 'allow')}
        >
          允许执行
        </Button>
      </div>
    </div>
  )
}
