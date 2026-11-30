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
  hasConversation: (conversationId: string) => boolean
  sessionApprovedTools: Set<string>
  approvalResolvers: Map<
    string,
    { conversationId: string; resolve: (decision: ApprovalDecision) => void }
  >
  setActiveAbortController: (
    conversationId: string,
    controller: AbortController | null
  ) => void
  isCurrentAbortController: (
    conversationId: string,
    controller: AbortController
  ) => boolean
  mutateConversations: (
    mutator: (conversations: AiConversation[]) => void
  ) => void
  setConversationStreaming: (conversationId: string, streaming: boolean) => void
  setStreamingState: (
    patch: Partial<{
      warnings: string[]
      attachedContexts: AiContextItem[]
    }>
  ) => void
  appendWarning: (warning: string) => void
  enqueueApproval: (req: PendingApprovalRequest) => void
  clearPendingApprovals: (toolCallIds: Set<string>) => void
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
    warnings: [],
    attachedContexts: [],
  })
  bridge.setConversationStreaming(conv.id, true)

  bridge.mutateConversations(conversations => {
    const target = conversations.find(c => c.id === conv.id)
    if (!target) return
    target.title = updatedTitle
    target.modelRef = activeModelRef
    target.providerId = activeProvider.id
    target.model = activeModelId
    target.updatedAt = Date.now()
    target.messages.push(userMsg, assistantMsg)
  })

  const controller = new AbortController()
  bridge.setActiveAbortController(conv.id, controller)
  const reasoningStartedAt = { value: 0 }

  let pendingTextDelta = ''
  let pendingReasoningDelta = ''
  let deltaRafId: number | null = null

  const patchAssistant = (mutator: (msg: AiMessage) => void) => {
    bridge.mutateConversations(conversations => {
      const targetConv = conversations.find(c => c.id === conv.id)
      if (!targetConv) return
      targetConv.updatedAt = Date.now()
      const msg = targetConv.messages.find(m => m.id === assistantMsgId)
      if (msg) {
        mutator(msg)
      }
    })
  }

  const flushPendingDeltas = () => {
    if (deltaRafId !== null) {
      window.cancelAnimationFrame(deltaRafId)
      deltaRafId = null
    }
    if (!pendingTextDelta && !pendingReasoningDelta) return
    const textChunk = pendingTextDelta
    const reasoningChunk = pendingReasoningDelta
    pendingTextDelta = ''
    pendingReasoningDelta = ''

    patchAssistant(msg => {
      if (reasoningChunk) {
        msg.reasoning = (msg.reasoning ?? '') + reasoningChunk
        msg.reasoningDurationMs = Date.now() - reasoningStartedAt.value
      }
      if (textChunk) {
        msg.content += textChunk
      }
    })
  }

  const scheduleDeltaFlush = () => {
    if (deltaRafId !== null) return
    if (
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      flushPendingDeltas()
      return
    }
    deltaRafId = window.requestAnimationFrame(() => {
      deltaRafId = null
      flushPendingDeltas()
    })
  }

  const upsertToolCall = (record: AiToolCallRecord) => {
    flushPendingDeltas()
    patchAssistant(msg => {
      const list = msg.toolCalls ?? []
      const idx = list.findIndex(t => t.id === record.id)
      if (idx >= 0) {
        list[idx] = record
      } else {
        list.push(record)
      }
      msg.toolCalls = list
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
    if (controller.signal.aborted) {
      return false
    }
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
      let settled = false
      const settle = (value: ApprovalDecision) => {
        if (settled) return
        settled = true
        controller.signal.removeEventListener('abort', onAbort)
        bridge.approvalResolvers.delete(req.toolCallId)
        resolve(value)
      }
      const onAbort = () => {
        bridge.clearPendingApprovals(new Set([req.toolCallId]))
        settle('deny')
      }

      bridge.approvalResolvers.set(req.toolCallId, {
        conversationId: conv.id,
        resolve: settle,
      })
      controller.signal.addEventListener('abort', onAbort, { once: true })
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
        pendingReasoningDelta += delta
        scheduleDeltaFlush()
      },
      onTextDelta: delta => {
        pendingTextDelta += delta
        scheduleDeltaFlush()
      },
      onWarning: bridge.appendWarning,
      onFinish: usage => {
        flushPendingDeltas()
        patchAssistant(msg => {
          msg.status = 'done'
          msg.usage = usage
        })
      },
    })

    if (isFirstMessage && bridge.getConfig().autoTitleWithFastModel) {
      const fastTarget = resolveModelTarget(bridge.getConfig(), 'fast')
      if (fastTarget && fastTarget.provider.protocol !== 'mock') {
        void runSimpleCompletion(
          fastTarget.provider,
          fastTarget.model.id,
          `Summarize this user message into a concise 4-10 word title without quotes:\n${text}`,
          'Return only the title text.',
          controller.signal
        )
          .then(title => {
            if (controller.signal.aborted || !bridge.hasConversation(conv.id)) {
              return
            }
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
    flushPendingDeltas()
    if (error instanceof DOMException && error.name === 'AbortError') {
      patchAssistant(msg => {
        msg.status = 'aborted'
      })
    } else {
      const message = error instanceof Error ? error.message : String(error)
      patchAssistant(msg => {
        msg.status = 'error'
        msg.error = message
      })
    }
  } finally {
    flushPendingDeltas()
    const orphanedIds = new Set<string>()
    for (const [id, entry] of bridge.approvalResolvers.entries()) {
      if (entry.conversationId === conv.id) {
        orphanedIds.add(id)
        entry.resolve('deny')
        bridge.approvalResolvers.delete(id)
      }
    }
    bridge.clearPendingApprovals(orphanedIds)
    if (bridge.isCurrentAbortController(conv.id, controller)) {
      bridge.setActiveAbortController(conv.id, null)
    }
    bridge.setConversationStreaming(conv.id, false)
    bridge.persistConversations()
  }
}
