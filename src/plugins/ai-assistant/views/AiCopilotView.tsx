import { useEffect, useState } from 'react'
import { Eraser, History, Plus, Search, Trash2, X } from 'lucide-react'
import {
  usePluginTranslation,
  type PluginApp,
  type WorkspaceSelection,
} from '@app/plugin'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cn } from '@/shared/lib/utils'
import { resolveModelTarget } from '../services/model-catalog'
import { useAiStore } from '../store'
import type { AiContextItem } from '../types'
import { Conversation } from '../components/ai/Conversation'
import { Message } from '../components/ai/Message'
import { PromptInput } from '../components/ai/PromptInput'

interface AiCopilotViewProps {
  app: PluginApp
  instanceId?: string
}

function selectionToContext(
  sel: WorkspaceSelection | null
): AiContextItem | null {
  if (!sel?.id) return null
  return {
    id: `selection:${sel.kind}:${sel.id}`,
    pluginId: 'workspace',
    title: sel.label ?? `${sel.kind}:${sel.id}`,
    content: JSON.stringify(sel, null, 2),
  }
}

export function AiCopilotView({ app, instanceId }: AiCopilotViewProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historySearch, setHistorySearch] = useState('')
  const [sharedContext, setSharedContext] = useState<AiContextItem | null>(
    () =>
      app.state.sharedGet<AiContextItem>('ai:context') ??
      selectionToContext(
        app.state.sharedGet<WorkspaceSelection>('workspace:selection') ?? null
      )
  )

  const conversations = useAiStore(state => state.conversations)
  const activeConversationId = useAiStore(state =>
    instanceId
      ? (state.instanceConversations[instanceId] ?? state.activeConversationId)
      : state.activeConversationId
  )
  const config = useAiStore(state => state.config)
  const skills = useAiStore(state => state.skills)
  const isStreaming = useAiStore(state => state.isStreaming)
  const pendingApprovals = useAiStore(state => state.pendingApprovals)
  const attachedContexts = useAiStore(state => state.attachedContexts)
  const warnings = useAiStore(state => state.warnings)

  useEffect(() => {
    const offContext = app.state.sharedSubscribe<AiContextItem>(
      'ai:context',
      ctx => {
        if (ctx) {
          setSharedContext(ctx)
        } else {
          setSharedContext(
            selectionToContext(
              app.state.sharedGet<WorkspaceSelection>('workspace:selection') ??
                null
            )
          )
        }
      }
    )
    const offSelection = app.state.sharedSubscribe<WorkspaceSelection>(
      'workspace:selection',
      sel => {
        if (!app.state.sharedGet<AiContextItem>('ai:context')) {
          setSharedContext(selectionToContext(sel ?? null))
        }
      }
    )
    return () => {
      offContext()
      offSelection()
    }
  }, [app])

  const activeConv =
    conversations.find(c => c.id === activeConversationId) ?? conversations[0]
  const messages = activeConv?.messages ?? []
  const lastAssistantId = [...messages]
    .reverse()
    .find(m => m.role === 'assistant')?.id

  const selectedModelRef = activeConv?.modelRef ?? config.roles.chat
  const resolvedTarget = resolveModelTarget(config, selectedModelRef)
  const activeModelLabel = resolvedTarget?.model.id ?? 'mock-copilot-v1'

  const filteredConversations = conversations.filter(c =>
    historySearch.trim()
      ? c.title.toLowerCase().includes(historySearch.trim().toLowerCase())
      : true
  )

  const lastMessage = messages[messages.length - 1]
  const scrollKey = `${activeConv?.id ?? ''}:${messages.length}:${lastMessage?.content.length ?? 0}:${lastMessage?.reasoning?.length ?? 0}:${lastMessage?.toolCalls?.length ?? 0}`
  const enabledMcpServers = config.mcpServers.filter(m => m.enabled)
  const enabledSkillsCount = skills.filter(s => s.enabled).length

  const handleApplyCode = (code: string, language?: string) => {
    app.events.emit('ai:apply-snippet', { code, language })
    app.toast(t('copilot.appliedSnippet'), 'success')
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact Right-Sidebar Copilot Header */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-foreground">
            {activeConv?.title ?? t('copilot.newChat')}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="truncate font-mono">{activeModelLabel}</span>
            {messages.length > 0 && (
              <span className="shrink-0 tabular-nums">
                · {t('copilot.messageCount', { count: messages.length })}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {messages.length > 0 && !isStreaming && (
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
            <PopoverContent align="end" className="w-64 p-2 space-y-2">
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
                          ? 'bg-brand-soft text-brand font-medium'
                          : 'hover:bg-accent text-foreground'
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
                        className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => useAiStore.getState().clearWarnings()}
              aria-label={t('copilot.dismissWarnings')}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      <Conversation
        isEmpty={messages.length === 0}
        scrollKey={scrollKey}
        skillsCount={enabledSkillsCount}
        mcpCount={enabledMcpServers.length}
        sharedContext={sharedContext}
        onSelectSuggestion={q =>
          void useAiStore.getState().sendMessage(q, undefined, {
            conversationId: activeConv?.id,
            modelRef: selectedModelRef,
          })
        }
      >
        {messages.map(msg => (
          <Message
            key={msg.id}
            message={msg}
            modelLabel={activeModelLabel}
            isLastAssistant={msg.id === lastAssistantId}
            pendingApprovals={pendingApprovals}
            onResolveApproval={(id, decision) =>
              useAiStore.getState().resolveApproval(id, decision)
            }
            onRegenerate={() =>
              void useAiStore.getState().regenerateLast(activeConv?.id)
            }
            onApplyCode={handleApplyCode}
          />
        ))}
      </Conversation>

      <PromptInput
        focusKey={activeConv?.id ?? ''}
        config={config}
        selectedModelRef={selectedModelRef}
        enableThinking={config.enableThinking}
        skills={skills}
        mcpServers={enabledMcpServers}
        attachedContexts={attachedContexts}
        availableContext={sharedContext}
        onSelectModel={ref => {
          if (activeConv) {
            useAiStore.getState().setConversationModel(activeConv.id, ref)
          }
          if (!instanceId) {
            void useAiStore.getState().setRoleModel('chat', ref)
          }
        }}
        onToggleFavoriteModel={ref =>
          void useAiStore.getState().toggleFavoriteModel(ref)
        }
        onToggleThinking={() =>
          void useAiStore.getState().updateConfig(prev => ({
            ...prev,
            enableThinking: !prev.enableThinking,
          }))
        }
        onAttachContext={ctx => {
          const current = useAiStore.getState().attachedContexts
          if (!current.some(c => c.id === ctx.id)) {
            useAiStore.getState().setAttachedContexts([...current, ctx])
          }
        }}
        onRemoveContext={id => useAiStore.getState().removeAttachedContext(id)}
        onSend={q =>
          void useAiStore.getState().sendMessage(q, undefined, {
            conversationId: activeConv?.id,
            modelRef: selectedModelRef,
          })
        }
        onStop={() => useAiStore.getState().stopGeneration()}
        isStreaming={isStreaming}
      />
    </div>
  )
}
