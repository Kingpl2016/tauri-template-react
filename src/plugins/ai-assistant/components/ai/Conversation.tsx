import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useVirtualizer, type Rect } from '@tanstack/react-virtual'
import {
  ArrowDown,
  Command,
  Moon,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { cn } from '@/shared/lib/utils'
import type { AiContextItem, AiMessage } from '../../types'

const VIRTUALIZATION_THRESHOLD = 20

function observeNonZeroElementRect(
  instance: { scrollElement: HTMLElement | null },
  cb: (rect: Rect) => void
) {
  const el = instance.scrollElement
  if (!el) return undefined

  const notify = () => {
    const { width, height } = el.getBoundingClientRect()
    if (height > 0) {
      cb({ width, height })
    }
  }

  notify()

  if (typeof ResizeObserver === 'undefined') return undefined
  const observer = new ResizeObserver(notify)
  observer.observe(el)
  return () => observer.disconnect()
}

const QUICK_ACTIONS = [
  {
    icon: Terminal,
    titleKey: 'copilot.quickActions.statusTitle',
    descKey: 'copilot.quickActions.statusDesc',
    promptKey: 'copilot.quickActions.statusPrompt',
  },
  {
    icon: Moon,
    titleKey: 'copilot.quickActions.themeTitle',
    descKey: 'copilot.quickActions.themeDesc',
    promptKey: 'copilot.quickActions.themePrompt',
  },
  {
    icon: Command,
    titleKey: 'copilot.quickActions.archTitle',
    descKey: 'copilot.quickActions.archDesc',
    promptKey: 'copilot.quickActions.archPrompt',
  },
] as const

interface ConversationProps {
  messages: readonly AiMessage[]
  scrollKey: string
  skillsCount: number
  mcpCount: number
  sharedContext: AiContextItem | null
  onSelectSuggestion: (text: string) => void
  renderMessage: (message: AiMessage) => ReactNode
}

export function Conversation({
  messages,
  scrollKey,
  skillsCount,
  mcpCount,
  sharedContext,
  onSelectSuggestion,
  renderMessage,
}: ConversationProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const scrollRef = useRef<HTMLDivElement>(null)
  const scrollRafRef = useRef<number | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)
  const isEmpty = messages.length === 0
  const shouldVirtualize = messages.length > VIRTUALIZATION_THRESHOLD

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: shouldVirtualize ? messages.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 120,
    getItemKey: index => messages[index]?.id ?? index,
    overscan: 6,
    gap: 16,
    initialRect: { width: 360, height: 640 },
    observeElementRect: observeNonZeroElementRect,
  })

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottom || messages.length === 0) return
    el.scrollTop = el.scrollHeight
  }, [scrollKey, stickToBottom, messages.length])

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current)
      }
    }
  }, [])

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null
      const el = scrollRef.current
      if (!el) return
      const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight
      setStickToBottom(distanceToBottom < 48)
    })
  }

  const scrollToBottom = () => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    setStickToBottom(true)
  }

  const virtualItems = virtualizer.getVirtualItems()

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
                  {t('copilot.readyTitle')}
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {t('copilot.readySubtitle')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-2 py-0.5">
                  <Sparkles className="h-2.5 w-2.5 text-brand" />
                  {t('copilot.skillsBadge', { count: skillsCount })}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-2 py-0.5">
                  <Wrench className="h-2.5 w-2.5 text-brand" />
                  {t('copilot.mcpBadge', { count: mcpCount })}
                </span>
                {sharedContext && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand-soft/60 px-2 py-0.5 text-brand">
                    {t('copilot.contextBadge', { title: sharedContext.title })}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              {QUICK_ACTIONS.map(item => {
                const Icon = item.icon
                return (
                  <button
                    key={item.titleKey}
                    type="button"
                    onClick={() => onSelectSuggestion(t(item.promptKey))}
                    className="group flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-background/60 p-2.5 text-start transition-colors hover:border-brand/40 hover:bg-brand-soft/25"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {t(item.titleKey)}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {t(item.descKey)}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : shouldVirtualize ? (
          <div
            className="relative w-full pb-2"
            style={{ height: `${virtualizer.getTotalSize()}px` }}
          >
            {virtualItems.map(virtualRow => {
              const msg = messages[virtualRow.index]
              if (!msg) return null
              return (
                <div
                  key={msg.id}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className="absolute top-0 left-0 w-full"
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {renderMessage(msg)}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-4 pb-2">
            {messages.map(msg => (
              <div key={msg.id}>{renderMessage(msg)}</div>
            ))}
          </div>
        )}
      </div>

      {!isEmpty && !stickToBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label={t('copilot.scrollToBottom')}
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
