import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUp, AtSign, Brain, Slash, Square, Wrench, X } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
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
import type {
  AiContextItem,
  AiMcpServerConfig,
  AiProviderConfig,
  ParsedSkill,
} from '../../types'

interface PromptInputProps {
  focusKey: string
  providers: readonly AiProviderConfig[]
  activeProviderId: string
  enableThinking: boolean
  skills: readonly ParsedSkill[]
  mcpServers: readonly AiMcpServerConfig[]
  attachedContexts: readonly AiContextItem[]
  availableContext: AiContextItem | null
  isStreaming: boolean
  onSelectProvider: (providerId: string) => void
  onToggleThinking: () => void
  onAttachContext: (ctx: AiContextItem) => void
  onRemoveContext: (id: string) => void
  onSend: (text: string) => void
  onStop: () => void
}

export function PromptInput({
  focusKey,
  providers,
  activeProviderId,
  enableThinking,
  skills,
  mcpServers,
  attachedContexts,
  availableContext,
  isStreaming,
  onSelectProvider,
  onToggleThinking,
  onAttachContext,
  onRemoveContext,
  onSend,
  onStop,
}: PromptInputProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const [text, setText] = useState('')
  const [skillMenuOpen, setSkillMenuOpen] = useState(false)
  const [selectedSkill, setSelectedSkill] = useState<ParsedSkill | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const enabledProviders = providers.filter(p => p.enabled)
  const enabledSkills = skills.filter(s => s.enabled)
  const skillFilter = text.startsWith('/') ? text.slice(1).toLowerCase() : ''
  const filteredSkills = skillFilter
    ? enabledSkills.filter(
        s =>
          s.name.toLowerCase().includes(skillFilter) ||
          s.description.toLowerCase().includes(skillFilter)
      )
    : enabledSkills

  useEffect(() => {
    textareaRef.current?.focus()
  }, [focusKey])

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return
    const payload = selectedSkill
      ? t('input.skillPrefix', { name: selectedSkill.name, text: trimmed })
      : trimmed
    onSend(payload)
    setText('')
    setSelectedSkill(null)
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
    } else if (!val.startsWith('/') && skillMenuOpen) {
      setSkillMenuOpen(false)
    }
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`
    }
  }

  const handleSelectSkill = (skill: ParsedSkill) => {
    setSelectedSkill(skill)
    if (text.startsWith('/')) {
      setText('')
    }
    setSkillMenuOpen(false)
    textareaRef.current?.focus()
  }

  const isContextAttached =
    availableContext && attachedContexts.some(c => c.id === availableContext.id)

  const hasChips = attachedContexts.length > 0 || selectedSkill !== null

  return (
    <div className="shrink-0 p-2.5 pt-1.5">
      <div className="rounded-2xl border border-border/80 bg-card/90 p-2.5 shadow-2xs transition-all focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/15">
        {hasChips && (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {selectedSkill && (
              <span className="inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand-soft px-1.5 py-0.5 text-[10px] font-medium text-brand">
                <span>/{selectedSkill.name}</span>
                <button
                  type="button"
                  onClick={() => setSelectedSkill(null)}
                  aria-label={t('input.removeSkill', {
                    name: selectedSkill.name,
                  })}
                  className="hover:text-foreground"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            )}
            {attachedContexts.map(ctx => (
              <span
                key={ctx.id}
                className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
              >
                <span>@{ctx.title}</span>
                <button
                  type="button"
                  onClick={() => onRemoveContext(ctx.id)}
                  aria-label={t('input.removeContext', { title: ctx.title })}
                  className="text-muted-foreground hover:text-foreground"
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
          placeholder={t('input.placeholder')}
          className="w-full resize-none bg-transparent text-xs leading-relaxed text-foreground placeholder:text-muted-foreground/80 focus:outline-none"
        />

        <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-border/50 pt-1.5">
          <div className="flex min-w-0 items-center gap-1">
            <Select value={activeProviderId} onValueChange={onSelectProvider}>
              <SelectTrigger className="h-6 w-auto max-w-[132px] gap-1 rounded-lg border-border/60 bg-background/80 px-2 text-[10px]">
                <SelectValue placeholder={t('input.selectProvider')} />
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
                  title={t('input.selectSkillTitle')}
                  className={cn(
                    'flex h-6 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] transition-colors',
                    selectedSkill
                      ? 'border-brand/40 bg-brand-soft text-brand'
                      : 'border-border/60 bg-background/60 text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Slash className="h-2.5 w-2.5" />
                  <span className="tabular-nums">{enabledSkills.length}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-1.5">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                  {t('input.availableSkills')}
                </div>
                {filteredSkills.length === 0 ? (
                  <div className="px-2 py-2 text-[11px] text-muted-foreground">
                    {t('input.noMatchingSkills')}
                  </div>
                ) : (
                  <div className="max-h-48 space-y-0.5 overflow-y-auto">
                    {filteredSkills.map(skill => (
                      <button
                        key={skill.dirName}
                        type="button"
                        onClick={() => handleSelectSkill(skill)}
                        className="flex w-full flex-col rounded-md px-2 py-1.5 text-start transition-colors hover:bg-accent"
                      >
                        <span className="text-xs font-medium text-foreground">
                          /{skill.name}
                        </span>
                        <span className="line-clamp-1 text-[10px] text-muted-foreground">
                          {skill.description || t('input.noDescription')}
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
                title={t('input.attachContextTitle', {
                  title: availableContext.title,
                })}
                className="flex h-6 items-center gap-0.5 rounded-lg border border-border/60 bg-background/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:border-brand/40 hover:text-brand"
              >
                <AtSign className="h-2.5 w-2.5" />
                <span className="max-w-[52px] truncate">
                  {availableContext.title}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleThinking}
              title={
                enableThinking ? t('input.thinkingOn') : t('input.thinkingOff')
              }
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-lg border transition-colors',
                enableThinking
                  ? 'border-brand/40 bg-brand-soft text-brand'
                  : 'border-border/60 text-muted-foreground hover:text-foreground'
              )}
            >
              <Brain className="h-3 w-3" />
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title={t('input.mcpCountTitle', {
                    count: mcpServers.length,
                  })}
                  className="flex h-6 items-center gap-0.5 rounded-lg border border-border/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Wrench className="h-2.5 w-2.5" />
                  {mcpServers.length > 0 && (
                    <span className="tabular-nums text-brand">
                      {mcpServers.length}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-60 p-2 text-xs space-y-1.5"
              >
                <div className="text-[11px] font-medium text-foreground">
                  {t('input.mcpMountedTitle', { count: mcpServers.length })}
                </div>
                {mcpServers.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    {t('input.mcpEmptyHint')}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {mcpServers.map(srv => (
                      <div
                        key={srv.id}
                        className="flex items-center justify-between rounded bg-muted/50 px-2 py-1 text-[11px]"
                      >
                        <span className="truncate font-medium">{srv.name}</span>
                        <span className="text-[10px] uppercase text-muted-foreground">
                          {srv.transport}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={t('input.stop')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-destructive text-white transition-opacity hover:opacity-90"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim()}
              aria-label={t('input.send')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-2xs transition-opacity disabled:opacity-35"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
