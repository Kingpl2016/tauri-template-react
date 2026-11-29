import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Sparkles } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

const SUGGESTIONS = [
  '查看当前软件状态与可用命令',
  '切换到深色模式',
  '帮我总结微插件架构规范',
] as const

interface ConversationProps {
  isEmpty: boolean
  scrollKey: string
  onSelectSuggestion: (text: string) => void
  children: React.ReactNode
}

export function Conversation({
  isEmpty,
  scrollKey,
  onSelectSuggestion,
  children,
}: ConversationProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottom) return
    el.scrollTop = el.scrollHeight
  }, [scrollKey, stickToBottom])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    setStickToBottom(distanceToBottom < 48)
  }

  const scrollToBottom = () => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    setStickToBottom(true)
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 py-3"
      >
        {isEmpty ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-center px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-foreground">
                AI 副驾已就绪
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                可直接控制软件界面与命令、调用已安装的 Skills 与 MCP 工具。
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {SUGGESTIONS.map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onSelectSuggestion(item)}
                  className="rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-brand/50 hover:bg-brand-soft/60 hover:text-foreground"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">{children}</div>
        )}
      </div>

      {!isEmpty && !stickToBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="回到底部"
          className={cn(
            'absolute bottom-2 right-3 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-canvas/95 text-muted-foreground shadow-sm transition-colors hover:text-foreground'
          )}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
