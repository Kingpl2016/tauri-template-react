import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  Command,
  Moon,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import type { AiContextItem } from '../../types'

const QUICK_ACTIONS = [
  {
    icon: Terminal,
    title: '检查软件与插件状态',
    desc: '列出已加载插件、页面与可用命令',
    prompt: '查看当前软件状态与可用命令',
  },
  {
    icon: Moon,
    title: '切换界面外观模式',
    desc: '通过 AI 工具控制深浅色或专注模式',
    prompt: '切换到深色模式',
  },
  {
    icon: Command,
    title: '微插件开发指引',
    desc: '查阅架构边界与 AI 服务自发现契约',
    prompt: '帮我总结微插件架构规范',
  },
] as const

interface ConversationProps {
  isEmpty: boolean
  scrollKey: string
  skillsCount: number
  mcpCount: number
  sharedContext: AiContextItem | null
  onSelectSuggestion: (text: string) => void
  children: React.ReactNode
}

export function Conversation({
  isEmpty,
  scrollKey,
  skillsCount,
  mcpCount,
  sharedContext,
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
          <div className="flex h-full min-h-[280px] flex-col justify-center gap-4 px-1">
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft text-brand shadow-2xs">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-foreground">
                  AI 副驾已就绪
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  可控制软件界面与命令、调用 Skills 与 MCP 工具
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-2 py-0.5">
                  <Sparkles className="h-2.5 w-2.5 text-brand" />
                  {skillsCount} 个技能
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-2 py-0.5">
                  <Wrench className="h-2.5 w-2.5 text-brand" />
                  {mcpCount} 个 MCP
                </span>
                {sharedContext && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand-soft/60 px-2 py-0.5 text-brand">
                    已感知 @{sharedContext.title}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              {QUICK_ACTIONS.map(item => {
                const Icon = item.icon
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onSelectSuggestion(item.prompt)}
                    className="group flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-background/60 p-2.5 text-start transition-all hover:border-brand/40 hover:bg-brand-soft/25"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {item.desc}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-2">{children}</div>
        )}
      </div>

      {!isEmpty && !stickToBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="回到底部"
          className={cn(
            'absolute bottom-2.5 right-3 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-canvas/95 text-muted-foreground shadow-md transition-colors hover:text-foreground'
          )}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
