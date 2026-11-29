import { useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUp, AtSign, Brain, Slash, Square, Wrench, X } from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/shared/lib/utils'
import type { AiContextItem, AiProviderConfig, ParsedSkill } from '../../types'

interface PromptInputProps {
  providers: readonly AiProviderConfig[]
  activeProviderId: string
  enableThinking: boolean
  skills: readonly ParsedSkill[]
  activeMcpCount: number
  attachedContexts: readonly AiContextItem[]
  availableContext: AiContextItem | null
  isStreaming: boolean
  onSelectProvider: (providerId: string) => void
  onToggleThinking: () => void
  onAttachContext: (ctx: AiContextItem) => void
  onRemoveContext: (id: string) => void
  onOpenSettings: () => void
  onSend: (text: string) => void
  onStop: () => void
}

export function PromptInput({
  providers,
  activeProviderId,
  enableThinking,
  skills,
  activeMcpCount,
  attachedContexts,
  availableContext,
  isStreaming,
  onSelectProvider,
  onToggleThinking,
  onAttachContext,
  onRemoveContext,
  onOpenSettings,
  onSend,
  onStop,
}: PromptInputProps) {
  const [text, setText] = useState('')
  const [skillMenuOpen, setSkillMenuOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const enabledProviders = providers.filter(p => p.enabled)
  const enabledSkills = skills.filter(s => s.enabled)

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return
    onSend(trimmed)
    setText('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  const handleChange = (val: string) => {
    setText(val)
    if (val === '/') {
      setSkillMenuOpen(true)
    }
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`
    }
  }

  const handleInsertSkill = (skill: ParsedSkill) => {
    const prefix = `请按技能「${skill.name}」处理：`
    setText(prev => (prev === '/' ? prefix : `${prefix}${prev}`))
    setSkillMenuOpen(false)
    textareaRef.current?.focus()
  }

  const isContextAttached =
    availableContext && attachedContexts.some(c => c.id === availableContext.id)

  return (
    <div className="shrink-0 border-t border-border/60 p-2.5">
      <div className="rounded-xl border border-border/80 bg-background/70 p-2 transition-colors focus-within:border-brand/50">
        {attachedContexts.length > 0 && (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {attachedContexts.map(ctx => (
              <span
                key={ctx.id}
                className="inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand-soft/60 px-1.5 py-0.5 text-[10px] font-medium text-brand"
              >
                <span>@{ctx.title}</span>
                <button
                  type="button"
                  onClick={() => onRemoveContext(ctx.id)}
                  aria-label={`移除 ${ctx.title}`}
                  className="hover:text-foreground"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={2}
          value={text}
          onChange={e => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入问题，输入 / 选择技能，Enter 发送…"
          className="w-full resize-none bg-transparent text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
        />

        <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-border/50 pt-1.5">
          <div className="flex min-w-0 items-center gap-1">
            <Select value={activeProviderId} onValueChange={onSelectProvider}>
              <SelectTrigger className="h-6 w-auto max-w-[126px] gap-1 border-border/60 bg-canvas/80 px-2 text-[10px]">
                <SelectValue placeholder="选择模型" />
              </SelectTrigger>
              <SelectContent>
                {enabledProviders.map(p => (
                  <SelectItem key={p.id} value={p.id} className="text-xs">
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover open={skillMenuOpen} onOpenChange={setSkillMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title="选择 Agent Skill (/)"
                  className="flex h-6 items-center gap-0.5 rounded-md border border-border/60 bg-canvas/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Slash className="h-2.5 w-2.5" />
                  <span className="tabular-nums">{enabledSkills.length}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-1.5">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                  可用 Skills（点击插入）
                </div>
                {enabledSkills.length === 0 ? (
                  <div className="px-2 py-2 text-[11px] text-muted-foreground">
                    暂无启用技能
                  </div>
                ) : (
                  <div className="max-h-48 space-y-0.5 overflow-y-auto">
                    {enabledSkills.map(skill => (
                      <button
                        key={skill.dirName}
                        type="button"
                        onClick={() => handleInsertSkill(skill)}
                        className="flex w-full flex-col rounded-md px-2 py-1.5 text-start transition-colors hover:bg-accent"
                      >
                        <span className="text-xs font-medium text-foreground">
                          /{skill.name}
                        </span>
                        <span className="line-clamp-1 text-[10px] text-muted-foreground">
                          {skill.description || '无描述'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            {availableContext && !isContextAttached && (
              <button
                type="button"
                onClick={() => onAttachContext(availableContext)}
                title={`附带上下文: ${availableContext.title}`}
                className="flex h-6 items-center gap-0.5 rounded-md border border-border/60 bg-canvas/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:border-brand/40 hover:text-brand"
              >
                <AtSign className="h-2.5 w-2.5" />
                <span className="max-w-[56px] truncate">
                  {availableContext.title}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleThinking}
              title={enableThinking ? '深度思考已开启' : '深度思考已关闭'}
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-md border transition-colors',
                enableThinking
                  ? 'border-brand/40 bg-brand-soft text-brand'
                  : 'border-border/60 text-muted-foreground hover:text-foreground'
              )}
            >
              <Brain className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title={`MCP 服务 (${activeMcpCount} 个已启用)`}
              className="flex h-6 items-center gap-0.5 rounded-md border border-border/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Wrench className="h-2.5 w-2.5" />
              {activeMcpCount > 0 && (
                <span className="tabular-nums text-brand">
                  {activeMcpCount}
                </span>
              )}
            </button>
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="停止生成"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-destructive text-white transition-opacity hover:opacity-90"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim()}
              aria-label="发送"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground transition-opacity disabled:opacity-40"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
