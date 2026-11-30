import type { PluginApp } from '@app/plugin'
import {
  DEFAULT_AI_CONFIG,
  createModelEntry,
  makeModelRef,
  resolveModelTarget,
} from '../services/model-catalog'
import type {
  AiConfigFile,
  AiContextItem,
  AiConversation,
  AiMessage,
  AiModelRef,
  AiToolCallRecord,
  ApprovalDecision,
  ParsedSkill,
  PendingApprovalRequest,
} from '../types'
import { deriveTitle, makeId } from './store-helpers'

export interface ChatTurnStoreBridge {
  getConfig: () => AiConfigFile
  getSkills: () => readonly ParsedSkill[]
  getApp: () => PluginApp | null
  sessionApprovedTools: Set<string>
  approvalResolvers: Map<string, (decision: ApprovalDecision) => void>
  setActiveAbortController: (controller: AbortController | null) => void
  isCurrentAbortController: (controller: AbortController) => boolean
  updateConversations: (
    updater: (conversations: AiConversation[]) => AiConversation[]
  ) => void
  setStreamingState: (
    patch: Partial<{
      isStreaming: boolean
      warnings: string[]
      attachedContexts: AiContextItem[]
    }>
  ) => void
  appendWarning: (warning: string) => void
  enqueueApproval: (req: PendingApprovalRequest) => void
  renameConversation: (id: string, title: string) => void
  persistConversations: () => void
}

export async function executeChatTurn(params: {
  conv: AiConversation
  text: string
  contexts: AiContextItem[]
  modelRef?: AiModelRef
  bridge: ChatTurnStoreBridge
}): Promise<void> {
  const { conv, text, contexts, modelRef, bridge } = params
  const config = bridge.getConfig()

  const userMsg: AiMessage = {
    id: makeId('msg-u'),
    role: 'user',
    content: text,
    contextChips: contexts.length > 0 ? [...contexts] : undefined,
    status: 'done',
    createdAt: Date.now(),
  }

  const assistantMsgId = makeId('msg-a')
  const assistantMsg: AiMessage = {
    id: assistantMsgId,
    role: 'assistant',
    content: '',
    reasoning: '',
    toolCalls: [],
    status: 'streaming',
    createdAt: Date.now(),
  }

  const resolved = resolveModelTarget(
    config,
    modelRef ?? conv.modelRef ?? 'chat'
  )
  const fallbackProvider = DEFAULT_AI_CONFIG.providers[0] ?? {
    id: 'mock-demo',
    name: '内置演示引擎',
    protocol: 'mock' as const,
    baseUrl: '',
    apiKey: '',
    enabled: true,
    models: [createModelEntry('mock-copilot-v1', { source: 'preset' })],
  }
  const activeProvider = resolved?.provider ?? fallbackProvider
  const activeModelId =
    resolved?.model.id ?? activeProvider.models[0]?.id ?? 'mock-copilot-v1'
  const activeModelRef =
    resolved?.ref ?? makeModelRef(activeProvider.id, activeModelId)

  const historySnapshot = [...conv.messages, userMsg]
  const isFirstMessage = conv.messages.length === 0
  const updatedTitle = isFirstMessage ? deriveTitle(text) : conv.title

  bridge.setStreamingState({
    isStreaming: true,
    warnings: [],
    attachedContexts: [],
  })
  bridge.updateConversations(conversations =>
    conversations.map(c =>
      c.id === conv.id
        ? {
            ...c,
            title: updatedTitle,
            modelRef: activeModelRef,
            providerId: activeProvider.id,
            model: activeModelId,
            updatedAt: Date.now(),
            messages: [...c.messages, userMsg, assistantMsg],
          }
        : c
    )
  )

  const controller = new AbortController()
  bridge.setActiveAbortController(controller)
  const reasoningStartedAt = { value: 0 }

  const patchAssistant = (updater: (msg: AiMessage) => AiMessage) => {
    bridge.updateConversations(conversations =>
      conversations.map(c =>
        c.id === conv.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map(m =>
                m.id === assistantMsgId ? updater(m) : m
              ),
            }
          : c
      )
    )
  }

  const upsertToolCall = (record: AiToolCallRecord) => {
    patchAssistant(msg => {
      const list = msg.toolCalls ?? []
      const exists = list.some(t => t.id === record.id)
      const nextList = exists
        ? list.map(t => (t.id === record.id ? record : t))
        : [...list, record]
      return { ...msg, toolCalls: nextList }
    })
  }

  const gateApproval = async (req: {
    toolCallId: string
    toolName: string
    description: string
    input: unknown
    source: AiToolCallRecord['source']
    requiresConfirmation: boolean
  }): Promise<boolean> => {
    if (
      !req.requiresConfirmation ||
      bridge.sessionApprovedTools.has(req.toolName)
    ) {
      return true
    }

    upsertToolCall({
      id: req.toolCallId,
      toolName: req.toolName,
      displayName: req.description,
      input: req.input,
      status: 'pending-approval',
      source: req.source,
    })

    const decision = await new Promise<ApprovalDecision>(resolve => {
      bridge.approvalResolvers.set(req.toolCallId, resolve)
      bridge.enqueueApproval({
        toolCallId: req.toolCallId,
        toolName: req.toolName,
        description: req.description,
        input: req.input,
        source: req.source,
      })
    })

    if (decision === 'allow-session') {
      bridge.sessionApprovedTools.add(req.toolName)
      return true
    }
    return decision === 'allow'
  }

  try {
    const { runAiTurn, runSimpleCompletion } =
      await import('../services/ai-client')
    await runAiTurn({
      app: bridge.getApp(),
      provider: activeProvider,
      modelId: activeModelId,
      config: bridge.getConfig(),
      skills: bridge.getSkills(),
      history: historySnapshot,
      extraContexts: contexts,
      signal: controller.signal,
      gateApproval,
      reportTool: upsertToolCall,
      onReasoningDelta: delta => {
        if (reasoningStartedAt.value === 0) {
          reasoningStartedAt.value = Date.now()
        }
        patchAssistant(msg => ({
          ...msg,
          reasoning: (msg.reasoning ?? '') + delta,
          reasoningDurationMs: Date.now() - reasoningStartedAt.value,
        }))
      },
      onTextDelta: delta => {
        patchAssistant(msg => ({
          ...msg,
          content: msg.content + delta,
        }))
      },
      onWarning: bridge.appendWarning,
      onFinish: usage => {
        patchAssistant(msg => ({
          ...msg,
          status: 'done',
          usage,
        }))
      },
    })

    if (isFirstMessage && bridge.getConfig().autoTitleWithFastModel) {
      const fastTarget = resolveModelTarget(bridge.getConfig(), 'fast')
      if (fastTarget && fastTarget.provider.protocol !== 'mock') {
        void runSimpleCompletion(
          fastTarget.provider,
          fastTarget.model.id,
          `Summarize this user message into a concise 4-10 word title without quotes:\n${text}`,
          'Return only the title text.'
        )
          .then(title => {
            const cleaned = title.replace(/["'《》「」\r\n]/g, '').trim()
            if (cleaned) {
              bridge.renameConversation(conv.id, cleaned.slice(0, 32))
            }
          })
          .catch(() => {
            // Silent fallback to derived title
          })
      }
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      patchAssistant(msg => ({ ...msg, status: 'aborted' }))
    } else {
      const message = error instanceof Error ? error.message : String(error)
      patchAssistant(msg => ({
        ...msg,
        status: 'error',
        error: message,
      }))
    }
  } finally {
    if (bridge.isCurrentAbortController(controller)) {
      bridge.setActiveAbortController(null)
    }
    bridge.setStreamingState({ isStreaming: false })
    bridge.persistConversations()
  }
}
