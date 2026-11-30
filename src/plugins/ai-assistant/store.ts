import { create } from 'zustand'
import type { PluginApp } from '@app/plugin'
import type {
  AiConfigFile,
  AiContextItem,
  AiConversation,
  AiMessage,
  AiModelCapabilities,
  AiModelEntry,
  AiModelRef,
  AiModelRole,
  AiProviderConfig,
  AiToolCallRecord,
  ApprovalDecision,
  ParsedSkill,
  PendingApprovalRequest,
} from './types'
import {
  DEFAULT_AI_CONFIG,
  PROVIDER_PRESET_TEMPLATES,
  createModelEntry,
  makeModelRef,
  migrateAiConfig,
  resolveModelTarget,
} from './services/model-catalog'
import { loadAllSkills } from './services/skills-manager'

export { DEFAULT_AI_CONFIG, PROVIDER_PRESET_TEMPLATES }

const CONFIG_FILE_NAME = 'ai'
const CONVERSATIONS_STORAGE_KEY = 'conversations'
const ACTIVE_CONVERSATION_KEY = 'activeConversationId'
const MAX_CONVERSATIONS = 50

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function createEmptyConversation(modelRef?: AiModelRef): AiConversation {
  const now = Date.now()
  return {
    id: makeId('conv'),
    title: '新对话',
    modelRef,
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return '新对话'
  return clean.length > 26 ? `${clean.slice(0, 26)}…` : clean
}

let pluginAppRef: PluginApp | null = null
let activeAbortController: AbortController | null = null
const approvalResolvers = new Map<
  string,
  (decision: ApprovalDecision) => void
>()
const sessionApprovedTools = new Set<string>()
let persistTimer: number | null = null
let activeHydratePromise: Promise<void> | null = null
let configEpoch = 0
let conversationsEpoch = 0

function scheduleConversationsSave(
  conversations: AiConversation[],
  activeId: string
): void {
  if (!pluginAppRef) return
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer)
  }
  const app = pluginAppRef
  persistTimer = window.setTimeout(() => {
    persistTimer = null
    void app.storage.set(
      CONVERSATIONS_STORAGE_KEY,
      conversations.slice(0, MAX_CONVERSATIONS)
    )
    void app.storage.set(ACTIVE_CONVERSATION_KEY, activeId)
  }, 250)
}

interface AiStoreState {
  hydrated: boolean
  config: AiConfigFile
  conversations: AiConversation[]
  activeConversationId: string
  /** Optional per-pane instance conversation overrides for multi-instance RightDock split */
  instanceConversations: Record<string, string>
  skills: ParsedSkill[]
  isStreaming: boolean
  pendingApprovals: PendingApprovalRequest[]
  attachedContexts: AiContextItem[]
  warnings: string[]

  bindApp: (app: PluginApp) => void
  hydrate: (app: PluginApp) => Promise<void>
  refreshSkills: () => Promise<void>
  updateConfig: (updater: (prev: AiConfigFile) => AiConfigFile) => Promise<void>
  setRoleModel: (role: AiModelRole, ref: AiModelRef) => Promise<void>
  toggleFavoriteModel: (ref: AiModelRef) => Promise<void>
  toggleModelEnabled: (providerId: string, modelId: string) => Promise<void>
  addCustomModel: (
    providerId: string,
    modelId: string,
    overrides?: Partial<AiModelEntry>
  ) => Promise<void>
  removeModel: (providerId: string, modelId: string) => Promise<void>
  updateModelCapabilities: (
    providerId: string,
    modelId: string,
    patch: Partial<AiModelCapabilities>
  ) => Promise<void>
  mergeFetchedModels: (
    providerId: string,
    entries: readonly AiModelEntry[]
  ) => Promise<void>
  setConversationModel: (conversationId: string, modelRef: AiModelRef) => void
  setAttachedContexts: (contexts: AiContextItem[]) => void
  removeAttachedContext: (id: string) => void
  createConversation: (instanceId?: string) => string
  selectConversation: (id: string, instanceId?: string) => void
  deleteConversation: (id: string) => void
  clearCurrentConversation: (conversationId?: string) => void
  renameConversation: (id: string, title: string) => void
  addProvider: (template: Omit<AiProviderConfig, 'id'>) => Promise<string>
  deleteProvider: (id: string) => Promise<void>
  clearWarnings: () => void
  resolveApproval: (toolCallId: string, decision: ApprovalDecision) => void
  sendMessage: (
    text: string,
    extraContexts?: AiContextItem[],
    options?: { conversationId?: string; modelRef?: AiModelRef }
  ) => Promise<void>
  stopGeneration: () => void
  regenerateLast: (conversationId?: string) => Promise<void>
}

const initialConv = createEmptyConversation()

export const useAiStore = create<AiStoreState>()((set, get) => ({
  hydrated: false,
  config: DEFAULT_AI_CONFIG,
  conversations: [initialConv],
  activeConversationId: initialConv.id,
  instanceConversations: {},
  skills: [],
  isStreaming: false,
  pendingApprovals: [],
  attachedContexts: [],
  warnings: [],

  bindApp: app => {
    pluginAppRef = app
  },

  hydrate: async app => {
    pluginAppRef = app
    if (activeHydratePromise) {
      return activeHydratePromise
    }

    const startConfigEpoch = configEpoch
    const startConvEpoch = conversationsEpoch

    activeHydratePromise = (async () => {
      try {
        const [savedRawConfig, savedConvs, savedActiveId] = await Promise.all([
          app.config.get<Record<string, unknown>>(CONFIG_FILE_NAME),
          app.storage.get<AiConversation[]>(CONVERSATIONS_STORAGE_KEY),
          app.storage.get<string>(ACTIVE_CONVERSATION_KEY),
        ])

        const mergedConfig = migrateAiConfig(savedRawConfig)

        const convs =
          savedConvs && savedConvs.length > 0
            ? savedConvs
            : [createEmptyConversation()]
        const activeId =
          savedActiveId && convs.some(c => c.id === savedActiveId)
            ? savedActiveId
            : (convs[0]?.id ?? createEmptyConversation().id)

        const effectiveDisabledSkills =
          configEpoch === startConfigEpoch
            ? mergedConfig.disabledSkills
            : get().config.disabledSkills
        const skills = await loadAllSkills(app, effectiveDisabledSkills)

        set(current => ({
          hydrated: true,
          config:
            configEpoch === startConfigEpoch ? mergedConfig : current.config,
          conversations:
            conversationsEpoch === startConvEpoch
              ? convs
              : current.conversations,
          activeConversationId:
            conversationsEpoch === startConvEpoch
              ? activeId
              : current.activeConversationId,
          skills,
        }))
      } catch {
        const skills = await loadAllSkills(
          app,
          DEFAULT_AI_CONFIG.disabledSkills
        )
        set({ hydrated: true, skills })
      } finally {
        activeHydratePromise = null
      }
    })()

    return activeHydratePromise
  },

  refreshSkills: async () => {
    const skills = await loadAllSkills(
      pluginAppRef,
      get().config.disabledSkills
    )
    set({ skills })
  },

  updateConfig: async updater => {
    configEpoch++
    const nextConfig = updater(get().config)
    set({ config: nextConfig })
    if (pluginAppRef) {
      await pluginAppRef.config.set(CONFIG_FILE_NAME, nextConfig)
    }
    const skills = await loadAllSkills(pluginAppRef, nextConfig.disabledSkills)
    set({ skills })
  },

  setRoleModel: async (role, ref) => {
    await get().updateConfig(prev => ({
      ...prev,
      roles: {
        ...prev.roles,
        [role]: ref,
      },
    }))
  },

  toggleFavoriteModel: async ref => {
    await get().updateConfig(prev => {
      const exists = prev.favoriteModels.includes(ref)
      return {
        ...prev,
        favoriteModels: exists
          ? prev.favoriteModels.filter(r => r !== ref)
          : [ref, ...prev.favoriteModels],
      }
    })
  },

  toggleModelEnabled: async (providerId, modelId) => {
    await get().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p =>
        p.id === providerId
          ? {
              ...p,
              models: p.models.map(m =>
                m.id === modelId ? { ...m, enabled: !m.enabled } : m
              ),
            }
          : p
      ),
    }))
  },

  addCustomModel: async (providerId, rawModelId, overrides) => {
    const modelId = rawModelId.trim()
    if (!modelId) return
    await get().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p => {
        if (p.id !== providerId) return p
        if (p.models.some(m => m.id === modelId)) {
          return {
            ...p,
            models: p.models.map(m =>
              m.id === modelId ? { ...m, enabled: true } : m
            ),
          }
        }
        return {
          ...p,
          models: [
            ...p.models,
            createModelEntry(modelId, { source: 'custom', ...overrides }),
          ],
        }
      }),
    }))
  },

  removeModel: async (providerId, modelId) => {
    await get().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p =>
        p.id === providerId
          ? { ...p, models: p.models.filter(m => m.id !== modelId) }
          : p
      ),
      favoriteModels: prev.favoriteModels.filter(
        r => r !== makeModelRef(providerId, modelId)
      ),
    }))
  },

  updateModelCapabilities: async (providerId, modelId, patch) => {
    await get().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p =>
        p.id === providerId
          ? {
              ...p,
              models: p.models.map(m =>
                m.id === modelId
                  ? { ...m, capabilities: { ...m.capabilities, ...patch } }
                  : m
              ),
            }
          : p
      ),
    }))
  },

  mergeFetchedModels: async (providerId, entries) => {
    await get().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p => {
        if (p.id !== providerId) return p
        const existingById = new Map(p.models.map(m => [m.id, m]))
        for (const entry of entries) {
          const cur = existingById.get(entry.id)
          if (cur) {
            existingById.set(entry.id, { ...cur, enabled: entry.enabled })
          } else {
            existingById.set(entry.id, entry)
          }
        }
        return { ...p, models: Array.from(existingById.values()) }
      }),
    }))
  },

  setConversationModel: (conversationId, modelRef) => {
    conversationsEpoch++
    set(state => {
      const next = state.conversations.map(c =>
        c.id === conversationId ? { ...c, modelRef } : c
      )
      scheduleConversationsSave(next, state.activeConversationId)
      return { conversations: next }
    })
  },

  setAttachedContexts: contexts => set({ attachedContexts: contexts }),

  removeAttachedContext: id =>
    set(state => ({
      attachedContexts: state.attachedContexts.filter(c => c.id !== id),
    })),

  createConversation: instanceId => {
    conversationsEpoch++
    const conv = createEmptyConversation(get().config.roles.chat)
    set(state => {
      const next = [conv, ...state.conversations].slice(0, MAX_CONVERSATIONS)
      scheduleConversationsSave(next, conv.id)
      return {
        conversations: next,
        activeConversationId: instanceId ? state.activeConversationId : conv.id,
        instanceConversations: instanceId
          ? { ...state.instanceConversations, [instanceId]: conv.id }
          : state.instanceConversations,
      }
    })
    return conv.id
  },

  selectConversation: (id, instanceId) => {
    conversationsEpoch++
    set(state => {
      if (instanceId) {
        return {
          instanceConversations: {
            ...state.instanceConversations,
            [instanceId]: id,
          },
        }
      }
      scheduleConversationsSave(state.conversations, id)
      return { activeConversationId: id }
    })
  },

  deleteConversation: id => {
    conversationsEpoch++
    set(state => {
      const remaining = state.conversations.filter(c => c.id !== id)
      const nextConvs =
        remaining.length > 0 ? remaining : [createEmptyConversation()]
      const nextActive =
        state.activeConversationId === id
          ? (nextConvs[0]?.id ?? '')
          : state.activeConversationId
      const nextInstMap: Record<string, string> = {}
      for (const [instId, convId] of Object.entries(
        state.instanceConversations
      )) {
        nextInstMap[instId] = convId === id ? nextActive : convId
      }
      scheduleConversationsSave(nextConvs, nextActive)
      return {
        conversations: nextConvs,
        activeConversationId: nextActive,
        instanceConversations: nextInstMap,
      }
    })
  },

  clearCurrentConversation: conversationId => {
    conversationsEpoch++
    set(state => {
      const targetId = conversationId ?? state.activeConversationId
      const next = state.conversations.map(c =>
        c.id === targetId
          ? { ...c, title: '新对话', messages: [], updatedAt: Date.now() }
          : c
      )
      scheduleConversationsSave(next, state.activeConversationId)
      return { conversations: next }
    })
  },

  renameConversation: (id, title) => {
    const trimmed = title.trim()
    if (!trimmed) return
    conversationsEpoch++
    set(state => {
      const next = state.conversations.map(c =>
        c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c
      )
      scheduleConversationsSave(next, state.activeConversationId)
      return { conversations: next }
    })
  },

  addProvider: async template => {
    const id = makeId('prov')
    const created: AiProviderConfig = {
      ...template,
      id,
      models: template.models.map(m => ({
        ...m,
        capabilities: { ...m.capabilities },
      })),
    }
    await get().updateConfig(prev => ({
      ...prev,
      providers: [...prev.providers, created],
    }))
    return id
  },

  deleteProvider: async id => {
    const current = get().config.providers
    if (current.length <= 1) return
    await get().updateConfig(prev => {
      const remaining = prev.providers.filter(p => p.id !== id)
      const fallbackProvider = remaining[0]
      const fallbackModel =
        fallbackProvider?.models.find(m => m.enabled) ??
        fallbackProvider?.models[0]
      const fallbackRef: AiModelRef =
        fallbackProvider && fallbackModel
          ? makeModelRef(fallbackProvider.id, fallbackModel.id)
          : DEFAULT_AI_CONFIG.roles.chat

      const sanitizeRole = (ref?: AiModelRef): AiModelRef =>
        ref && !ref.startsWith(`${id}::`) ? ref : fallbackRef

      return {
        ...prev,
        providers: remaining,
        favoriteModels: prev.favoriteModels.filter(
          r => !r.startsWith(`${id}::`)
        ),
        roles: {
          chat: sanitizeRole(prev.roles.chat),
          fast: sanitizeRole(prev.roles.fast),
          reasoning: sanitizeRole(prev.roles.reasoning),
          serviceDefault: sanitizeRole(prev.roles.serviceDefault),
        },
      }
    })
  },

  clearWarnings: () => set({ warnings: [] }),

  resolveApproval: (toolCallId, decision) => {
    const resolver = approvalResolvers.get(toolCallId)
    if (resolver) {
      approvalResolvers.delete(toolCallId)
      resolver(decision)
    }
    set(state => ({
      pendingApprovals: state.pendingApprovals.filter(
        p => p.toolCallId !== toolCallId
      ),
    }))
  },

  stopGeneration: () => {
    if (activeAbortController) {
      activeAbortController.abort()
      activeAbortController = null
    }
    for (const [id, resolver] of approvalResolvers.entries()) {
      resolver('deny')
      approvalResolvers.delete(id)
    }
    set({ isStreaming: false, pendingApprovals: [] })
  },

  sendMessage: async (rawText, extraContexts, options) => {
    const text = rawText.trim()
    if (!text || get().isStreaming) return

    const state = get()
    const convId = options?.conversationId ?? state.activeConversationId
    const conv =
      state.conversations.find(c => c.id === convId) ?? state.conversations[0]
    if (!conv) return

    const contexts =
      extraContexts && extraContexts.length > 0
        ? extraContexts
        : state.attachedContexts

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
      state.config,
      options?.modelRef ?? conv.modelRef ?? 'chat'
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

    conversationsEpoch++
    set(prev => ({
      isStreaming: true,
      warnings: [],
      attachedContexts: [],
      conversations: prev.conversations.map(c =>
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
      ),
    }))

    const controller = new AbortController()
    activeAbortController = controller
    const reasoningStartedAt = { value: 0 }

    const patchAssistant = (updater: (msg: AiMessage) => AiMessage) => {
      set(prev => ({
        conversations: prev.conversations.map(c =>
          c.id === conv.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map(m =>
                  m.id === assistantMsgId ? updater(m) : m
                ),
              }
            : c
        ),
      }))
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
      if (!req.requiresConfirmation || sessionApprovedTools.has(req.toolName)) {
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
        approvalResolvers.set(req.toolCallId, resolve)
        set(prev => ({
          pendingApprovals: [
            ...prev.pendingApprovals,
            {
              toolCallId: req.toolCallId,
              toolName: req.toolName,
              description: req.description,
              input: req.input,
              source: req.source,
            },
          ],
        }))
      })

      if (decision === 'allow-session') {
        sessionApprovedTools.add(req.toolName)
        return true
      }
      return decision === 'allow'
    }

    try {
      const { runAiTurn, runSimpleCompletion } =
        await import('./services/ai-client')
      await runAiTurn({
        app: pluginAppRef,
        provider: activeProvider,
        modelId: activeModelId,
        config: get().config,
        skills: get().skills,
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
        onWarning: warning => {
          set(prev => ({ warnings: [...prev.warnings, warning] }))
        },
        onFinish: usage => {
          patchAssistant(msg => ({
            ...msg,
            status: 'done',
            usage,
          }))
        },
      })

      // Optional fast-model background title naming on first turn
      if (isFirstMessage && get().config.autoTitleWithFastModel) {
        const fastTarget = resolveModelTarget(get().config, 'fast')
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
                get().renameConversation(conv.id, cleaned.slice(0, 32))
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
      if (activeAbortController === controller) {
        activeAbortController = null
      }
      set({ isStreaming: false })
      scheduleConversationsSave(get().conversations, get().activeConversationId)
    }
  },

  regenerateLast: async conversationId => {
    const state = get()
    if (state.isStreaming) return
    const targetId = conversationId ?? state.activeConversationId
    const conv = state.conversations.find(c => c.id === targetId)
    if (!conv || conv.messages.length === 0) return

    const lastUserIdx = [...conv.messages]
      .reverse()
      .findIndex(m => m.role === 'user')
    if (lastUserIdx === -1) return

    const idx = conv.messages.length - 1 - lastUserIdx
    const lastUser = conv.messages[idx]
    if (!lastUser) return

    conversationsEpoch++
    set(prev => ({
      conversations: prev.conversations.map(c =>
        c.id === conv.id ? { ...c, messages: c.messages.slice(0, idx) } : c
      ),
    }))

    await get().sendMessage(lastUser.content, lastUser.contextChips, {
      conversationId: conv.id,
      modelRef: conv.modelRef,
    })
  },
}))

export function resetAiSessionApprovalsForTest(): void {
  sessionApprovedTools.clear()
  activeHydratePromise = null
}
