import { useState } from 'react'
import { Eraser, History, Plus, Search, Settings2, Trash2 } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import { useAiStore } from '../../store'
import type { AiConversation } from '../../types'

export function CopilotHeader({
  activeConv,
  conversations,
  activeModelLabel,
  messagesCount,
  isStreaming,
  instanceId,
  onOpenSettings,
}: {
  activeConv?: AiConversation
  conversations: readonly AiConversation[]
  activeModelLabel: string
  messagesCount: number
  isStreaming: boolean
  instanceId?: string
  onOpenSettings?: () => void
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historySearch, setHistorySearch] = useState('')

  const filteredConversations = conversations.filter(c =>
    historySearch.trim()
      ? c.title.toLowerCase().includes(historySearch.trim().toLowerCase())
      : true
  )

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3">
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold text-foreground">
          {activeConv?.title ?? t('copilot.newChat')}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="truncate font-mono">{activeModelLabel}</span>
          {messagesCount > 0 && (
            <span className="shrink-0 tabular-nums">
              · {t('copilot.messageCount', { count: messagesCount })}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {messagesCount > 0 && !isStreaming && (
          <button
            type="button"
            onClick={() =>
              useAiStore.getState().clearCurrentConversation(activeConv?.id)
            }
            title={t('copilot.clearChat')}
            aria-label={t('copilot.clearChat')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => useAiStore.getState().createConversation(instanceId)}
          title={t('copilot.newChat')}
          aria-label={t('copilot.newChat')}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <Popover open={historyOpen} onOpenChange={setHistoryOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              title={t('copilot.history')}
              aria-label={t('copilot.history')}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <History className="h-3.5 w-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 space-y-2 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                placeholder={t('copilot.searchHistory')}
                className="h-7 pl-6 text-xs"
              />
            </div>
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {filteredConversations.map(conv => {
                const isActive = conv.id === activeConv?.id
                return (
                  <div
                    key={conv.id}
                    className={cn(
                      'group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs',
                      isActive
                        ? 'bg-brand-soft font-medium text-brand'
                        : 'text-foreground hover:bg-accent'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        useAiStore
                          .getState()
                          .selectConversation(conv.id, instanceId)
                        setHistoryOpen(false)
                      }}
                      className="min-w-0 flex-1 truncate text-start"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        useAiStore.getState().deleteConversation(conv.id)
                      }
                      aria-label={t('copilot.deleteChat', {
                        title: conv.title,
                      })}
                      className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )
              })}
            </div>
          </PopoverContent>
        </Popover>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            title={t('copilot.openSettings')}
            aria-label={t('copilot.openSettings')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
