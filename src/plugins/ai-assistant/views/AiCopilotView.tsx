import { X } from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { Conversation } from '../components/ai/Conversation'
import { CopilotHeader } from '../components/ai/CopilotHeader'
import { Message } from '../components/ai/Message'
import { PromptInput } from '../components/ai/PromptInput'
import { useSharedAiContext } from '../hooks/useSharedAiContext'
import { resolveModelTarget } from '../services/model-catalog'
import { useAiStore } from '../store'

interface AiCopilotViewProps {
  app: PluginApp
  instanceId?: string
  onOpenSettings?: () => void
}

export function AiCopilotView({
  app,
  instanceId,
  onOpenSettings,
}: AiCopilotViewProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const sharedContext = useSharedAiContext(app)

  const conversations = useAiStore(state => state.conversations)
  const activeConversationId = useAiStore(state =>
    instanceId
      ? (state.instanceConversations[instanceId] ?? state.activeConversationId)
      : state.activeConversationId
  )
  const config = useAiStore(state => state.config)
  const skills = useAiStore(state => state.skills)
  const pendingApprovals = useAiStore(state => state.pendingApprovals)
  const attachedContexts = useAiStore(state => state.attachedContexts)
  const warnings = useAiStore(state => state.warnings)

  const activeConv =
    conversations.find(c => c.id === activeConversationId) ?? conversations[0]
  const isStreaming = useAiStore(state =>
    activeConv
      ? Boolean(state.streamingConversations[activeConv.id])
      : state.isStreaming
  )
  const messages = activeConv?.messages ?? []
  let lastAssistantId: string | undefined
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === 'assistant') {
      lastAssistantId = messages[i]?.id
      break
    }
  }

  const selectedModelRef = activeConv?.modelRef ?? config.roles.chat
  const resolvedTarget = resolveModelTarget(config, selectedModelRef)
  const activeModelLabel = resolvedTarget?.model.id ?? 'mock-copilot-v1'

  const lastMessage = messages[messages.length - 1]
  const scrollKey = `${activeConv?.id ?? ''}:${messages.length}:${lastMessage?.content.length ?? 0}:${lastMessage?.reasoning?.length ?? 0}:${lastMessage?.toolCalls?.length ?? 0}`
  const enabledMcpServers = config.mcpServers.filter(m => m.enabled)
  const enabledSkillsCount = skills.filter(s => s.enabled).length

  const handleApplyCode = (code: string, language?: string) => {
    app.events.emit('ai:apply-snippet', { code, language })
    app.toast(t('copilot.appliedSnippet'), 'success')
  }

  const handleResolveApproval = (
    id: string,
    decision: 'allow' | 'allow-session' | 'deny'
  ) => {
    useAiStore.getState().resolveApproval(id, decision)
  }

  const handleRegenerate = () => {
    void useAiStore.getState().regenerateLast(activeConv?.id)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <CopilotHeader
        activeConv={activeConv}
        conversations={conversations}
        activeModelLabel={activeModelLabel}
        messagesCount={messages.length}
        isStreaming={isStreaming}
        instanceId={instanceId}
        onOpenSettings={onOpenSettings}
      />

      {warnings.length > 0 && (
        <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              {warnings.map((w, i) => (
                <div key={`${i}:${w}`}>{w}</div>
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
        messages={messages}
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
        renderMessage={msg => (
          <Message
            message={msg}
            modelLabel={activeModelLabel}
            isLastAssistant={msg.id === lastAssistantId}
            pendingApprovals={pendingApprovals}
            onResolveApproval={handleResolveApproval}
            onRegenerate={handleRegenerate}
            onApplyCode={handleApplyCode}
          />
        )}
      />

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
        onStop={() => useAiStore.getState().stopGeneration(activeConv?.id)}
        isStreaming={isStreaming}
      />
    </div>
  )
}
