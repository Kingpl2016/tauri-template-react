import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { PluginApp } from '@app/plugin'
import type {
  AiConfigFile,
  AiContextItem,
  AiConversation,
  AiModelCapabilities,
  AiModelEntry,
  AiModelRef,
  AiModelRole,
  AiProviderConfig,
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
} from './services/model-catalog'
import { loadAllSkills } from './services/skills-manager'
import { executeChatTurn } from './state/chat-runner'
import {
  ACTIVE_CONVERSATION_KEY,
  CONFIG_FILE_NAME,
  CONVERSATIONS_STORAGE_KEY,
  MAX_CONVERSATIONS,
  createEmptyConversation,
  makeId,
  scheduleConversationsSave,
} from './state/store-helpers'

export { DEFAULT_AI_CONFIG, PROVIDER_PRESET_TEMPLATES }

let pluginAppRef: PluginApp | null = null
const activeAbortControllers = new Map<string, AbortController>()
const approvalResolvers = new Map<
  string,
  { conversationId: string; resolve: (decision: ApprovalDecision) => void }
>()
const sessionApprovedTools = new Set<string>()
let activeHydratePromise: Promise<void> | null = null
let configEpoch = 0
let conversationsEpoch = 0
let configSaveTimer: number | null = null

function areStringArraysEqual(
  a: readonly string[],
  b: readonly string[]
): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function persistAiConfig(
  app: PluginApp | null,
  config: AiConfigFile,
  debounce: boolean
): Promise<void> {
  if (!app) return Promise.resolve()
  if (!debounce) {
    if (configSaveTimer !== null) {
      window.clearTimeout(configSaveTimer)
      configSaveTimer = null
    }
    return app.config.set(CONFIG_FILE_NAME, config)
  }

  if (configSaveTimer !== null) {
    window.clearTimeout(configSaveTimer)
  }
  return new Promise(resolve => {
    configSaveTimer = window.setTimeout(() => {
      configSaveTimer = null
      void app.config.set(CONFIG_FILE_NAME, config).finally(resolve)
    }, 300)
  })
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
  streamingConversations: Record<string, boolean>
  pendingApprovals: PendingApprovalRequest[]
  attachedContexts: AiContextItem[]
  warnings: string[]

  bindApp: (app: PluginApp) => void
  hydrate: (app: PluginApp) => Promise<void>
  refreshSkills: () => Promise<void>
  updateConfig: (
    updater: (prev: AiConfigFile) => AiConfigFile,
    options?: { debounceSave?: boolean }
  ) => Promise<void>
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
  stopGeneration: (conversationId?: string) => void
  regenerateLast: (conversationId?: string) => Promise<void>
}

const initialConv = createEmptyConversation()

export const useAiStore = create<AiStoreState>()(
  immer((set, get) => ({
    hydrated: false,
    config: DEFAULT_AI_CONFIG,
    conversations: [initialConv],
    activeConversationId: initialConv.id,
    instanceConversations: {},
    skills: [],
    isStreaming: false,
    streamingConversations: {},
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
          const [savedRawConfig, savedConvs, savedActiveId] = await Promise.all(
            [
              app.config.get<Record<string, unknown>>(CONFIG_FILE_NAME),
              app.storage.get<AiConversation[]>(CONVERSATIONS_STORAGE_KEY),
              app.storage.get<string>(ACTIVE_CONVERSATION_KEY),
            ]
          )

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

          set(draft => {
            draft.hydrated = true
            if (configEpoch === startConfigEpoch) {
              draft.config = mergedConfig
            }
            if (conversationsEpoch === startConvEpoch) {
              draft.conversations = convs
              draft.activeConversationId = activeId
            }
            draft.skills = skills
          })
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

    updateConfig: async (updater, options) => {
      const epoch = ++configEpoch
      const prevDisabled = get().config.disabledSkills
      const nextConfig = updater(get().config)
      set({ config: nextConfig })

      const savePromise = persistAiConfig(
        pluginAppRef,
        nextConfig,
        Boolean(options?.debounceSave)
      )

      if (!areStringArraysEqual(prevDisabled, nextConfig.disabledSkills)) {
        const [, skills] = await Promise.all([
          savePromise,
          loadAllSkills(pluginAppRef, nextConfig.disabledSkills),
        ])
        if (configEpoch === epoch) {
          set({ skills })
        }
      } else {
        await savePromise
      }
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
      set(draft => {
        const conv = draft.conversations.find(c => c.id === conversationId)
        if (conv) {
          conv.modelRef = modelRef
        }
      })
      const state = get()
      scheduleConversationsSave(
        pluginAppRef,
        state.conversations,
        state.activeConversationId
      )
    },

    setAttachedContexts: contexts => set({ attachedContexts: contexts }),

    removeAttachedContext: id =>
      set(draft => {
        draft.attachedContexts = draft.attachedContexts.filter(c => c.id !== id)
      }),

    createConversation: instanceId => {
      conversationsEpoch++
      const conv = createEmptyConversation(get().config.roles.chat)
      set(draft => {
        draft.conversations = [conv, ...draft.conversations].slice(
          0,
          MAX_CONVERSATIONS
        )
        if (instanceId) {
          draft.instanceConversations[instanceId] = conv.id
        } else {
          draft.activeConversationId = conv.id
        }
      })
      scheduleConversationsSave(pluginAppRef, get().conversations, conv.id)
      return conv.id
    },

    selectConversation: (id, instanceId) => {
      conversationsEpoch++
      if (instanceId) {
        set(draft => {
          draft.instanceConversations[instanceId] = id
        })
        return
      }
      set({ activeConversationId: id })
      scheduleConversationsSave(pluginAppRef, get().conversations, id)
    },

    deleteConversation: id => {
      conversationsEpoch++
      get().stopGeneration(id)
      set(draft => {
        const remaining = draft.conversations.filter(c => c.id !== id)
        const nextConvs =
          remaining.length > 0 ? remaining : [createEmptyConversation()]
        const nextActive =
          draft.activeConversationId === id
            ? (nextConvs[0]?.id ?? '')
            : draft.activeConversationId
        for (const [instId, convId] of Object.entries(
          draft.instanceConversations
        )) {
          if (convId === id) {
            draft.instanceConversations[instId] = nextActive
          }
        }
        draft.conversations = nextConvs
        draft.activeConversationId = nextActive
      })
      const state = get()
      scheduleConversationsSave(
        pluginAppRef,
        state.conversations,
        state.activeConversationId
      )
    },

    clearCurrentConversation: conversationId => {
      conversationsEpoch++
      const targetId = conversationId ?? get().activeConversationId
      get().stopGeneration(targetId)
      set(draft => {
        const conv = draft.conversations.find(c => c.id === targetId)
        if (conv) {
          conv.title = '新对话'
          conv.messages = []
          conv.updatedAt = Date.now()
        }
      })
      const state = get()
      scheduleConversationsSave(
        pluginAppRef,
        state.conversations,
        state.activeConversationId
      )
    },

    renameConversation: (id, title) => {
      const trimmed = title.trim()
      if (!trimmed) return
      conversationsEpoch++
      set(draft => {
        const conv = draft.conversations.find(c => c.id === id)
        if (conv) {
          conv.title = trimmed
          conv.updatedAt = Date.now()
        }
      })
      const state = get()
      scheduleConversationsSave(
        pluginAppRef,
        state.conversations,
        state.activeConversationId
      )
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
      const entry = approvalResolvers.get(toolCallId)
      if (entry) {
        approvalResolvers.delete(toolCallId)
        entry.resolve(decision)
      }
      set(draft => {
        draft.pendingApprovals = draft.pendingApprovals.filter(
          p => p.toolCallId !== toolCallId
        )
      })
    },

    stopGeneration: conversationId => {
      if (conversationId) {
        const ctrl = activeAbortControllers.get(conversationId)
        if (ctrl) {
          ctrl.abort()
          activeAbortControllers.delete(conversationId)
        }
        const cancelledIds = new Set<string>()
        for (const [id, entry] of approvalResolvers.entries()) {
          if (entry.conversationId === conversationId) {
            cancelledIds.add(id)
            entry.resolve('deny')
            approvalResolvers.delete(id)
          }
        }
        set(draft => {
          draft.streamingConversations[conversationId] = false
          draft.isStreaming = Object.values(draft.streamingConversations).some(
            Boolean
          )
          if (cancelledIds.size > 0) {
            draft.pendingApprovals = draft.pendingApprovals.filter(
              p => !cancelledIds.has(p.toolCallId)
            )
          }
        })
        return
      }

      for (const ctrl of activeAbortControllers.values()) {
        ctrl.abort()
      }
      activeAbortControllers.clear()
      for (const [id, entry] of approvalResolvers.entries()) {
        entry.resolve('deny')
        approvalResolvers.delete(id)
      }
      set({
        isStreaming: false,
        streamingConversations: {},
        pendingApprovals: [],
      })
    },

    sendMessage: async (rawText, extraContexts, options) => {
      const text = rawText.trim()
      if (!text) return

      const state = get()
      const convId = options?.conversationId ?? state.activeConversationId
      const conv =
        state.conversations.find(c => c.id === convId) ?? state.conversations[0]
      if (!conv || state.streamingConversations[conv.id]) return

      const contexts =
        extraContexts && extraContexts.length > 0
          ? extraContexts
          : state.attachedContexts

      conversationsEpoch++
      await executeChatTurn({
        conv,
        text,
        contexts,
        modelRef: options?.modelRef,
        bridge: {
          getConfig: () => get().config,
          getSkills: () => get().skills,
          getApp: () => pluginAppRef,
          hasConversation: id => {
            const found = get().conversations.find(c => c.id === id)
            return Boolean(found && found.messages.length > 0)
          },
          sessionApprovedTools,
          approvalResolvers,
          setActiveAbortController: (id, ctrl) => {
            if (ctrl) {
              activeAbortControllers.set(id, ctrl)
            } else {
              activeAbortControllers.delete(id)
            }
          },
          isCurrentAbortController: (id, ctrl) =>
            activeAbortControllers.get(id) === ctrl,
          mutateConversations: mutator =>
            set(draft => mutator(draft.conversations)),
          setConversationStreaming: (id, streaming) =>
            set(draft => {
              draft.streamingConversations[id] = streaming
              draft.isStreaming = Object.values(
                draft.streamingConversations
              ).some(Boolean)
            }),
          setStreamingState: patch => set(patch),
          appendWarning: warning =>
            set(draft => {
              draft.warnings.push(warning)
            }),
          enqueueApproval: req =>
            set(draft => {
              draft.pendingApprovals.push(req)
            }),
          clearPendingApprovals: ids =>
            set(draft => {
              if (ids.size > 0) {
                draft.pendingApprovals = draft.pendingApprovals.filter(
                  p => !ids.has(p.toolCallId)
                )
              }
            }),
          renameConversation: (id, title) =>
            get().renameConversation(id, title),
          persistConversations: () =>
            scheduleConversationsSave(
              pluginAppRef,
              get().conversations,
              get().activeConversationId
            ),
        },
      })
    },

    regenerateLast: async conversationId => {
      const state = get()
      const targetId = conversationId ?? state.activeConversationId
      if (state.streamingConversations[targetId] || state.isStreaming) return
      const conv = state.conversations.find(c => c.id === targetId)
      if (!conv || conv.messages.length === 0) return

      let idx = -1
      for (let i = conv.messages.length - 1; i >= 0; i -= 1) {
        if (conv.messages[i]?.role === 'user') {
          idx = i
          break
        }
      }
      if (idx === -1) return

      const lastUser = conv.messages[idx]
      if (!lastUser) return

      conversationsEpoch++
      set(draft => {
        const target = draft.conversations.find(c => c.id === conv.id)
        if (target) {
          target.messages = target.messages.slice(0, idx)
        }
      })

      await get().sendMessage(lastUser.content, lastUser.contextChips, {
        conversationId: conv.id,
        modelRef: conv.modelRef,
      })
    },
  }))
)

export function resetAiSessionApprovalsForTest(): void {
  sessionApprovedTools.clear()
  activeHydratePromise = null
}
