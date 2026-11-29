import { create } from 'zustand'
import type { PluginApp } from '@app/plugin'
import type {
  AiConfigFile,
  AiContextItem,
  AiConversation,
  AiMessage,
  AiToolCallRecord,
  ApprovalDecision,
  ParsedSkill,
  PendingApprovalRequest,
} from './types'
import { runAiTurn } from './services/ai-client'
import { loadAllSkills } from './services/skills-manager'

const CONFIG_FILE_NAME = 'ai'
const CONVERSATIONS_STORAGE_KEY = 'conversations'
const ACTIVE_CONVERSATION_KEY = 'activeConversationId'
const MAX_CONVERSATIONS = 50

export const DEFAULT_AI_CONFIG: AiConfigFile = {
  version: 1,
  activeProviderId: 'mock-demo',
  systemPrompt:
    '你是高效精准的桌面工作区 AI 副驾。回答保持结构化与简洁，优先使用中文回复。',
  temperature: 0.3,
  enableThinking: true,
  autoApproveSafeUi: true,
  autoApproveCommands: false,
  providers: [
    {
      id: 'mock-demo',
      name: '内置演示引擎 (Mock)',
      protocol: 'mock',
      baseUrl: '',
      apiKey: '',
      model: 'mock-copilot-v1',
      enabled: true,
      supportsReasoning: true,
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      protocol: 'openai-compatible',
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: '',
      model: 'deepseek-chat',
      enabled: true,
      supportsReasoning: true,
    },
    {
      id: 'openai',
      name: 'OpenAI',
      protocol: 'openai-compatible',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o',
      enabled: true,
      supportsReasoning: false,
    },
    {
      id: 'ollama',
      name: 'Ollama (本地)',
      protocol: 'openai-compatible',
      baseUrl: 'http://localhost:11434/v1',
      apiKey: 'ollama',
      model: 'qwen2.5-coder:14b',
      enabled: true,
      supportsReasoning: true,
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      protocol: 'anthropic',
      baseUrl: '',
      apiKey: '',
      model: 'claude-3-7-sonnet-20250219',
      enabled: true,
      supportsReasoning: true,
    },
    {
      id: 'google',
      name: 'Google Gemini',
      protocol: 'google',
      baseUrl: '',
      apiKey: '',
      model: 'gemini-2.5-flash',
      enabled: true,
      supportsReasoning: true,
    },
  ],
  mcpServers: [],
  disabledSkills: [],
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function createEmptyConversation(): AiConversation {
  const now = Date.now()
  return {
    id: makeId('conv'),
    title: '新对话',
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
  skills: ParsedSkill[]
  isStreaming: boolean
  pendingApprovals: PendingApprovalRequest[]
  attachedContexts: AiContextItem[]
  warnings: string[]

  hydrate: (app: PluginApp) => Promise<void>
  refreshSkills: () => Promise<void>
  updateConfig: (updater: (prev: AiConfigFile) => AiConfigFile) => Promise<void>
  setAttachedContexts: (contexts: AiContextItem[]) => void
  removeAttachedContext: (id: string) => void
  createConversation: () => string
  selectConversation: (id: string) => void
  deleteConversation: (id: string) => void
  renameConversation: (id: string, title: string) => void
  clearWarnings: () => void
  resolveApproval: (toolCallId: string, decision: ApprovalDecision) => void
  sendMessage: (text: string, extraContexts?: AiContextItem[]) => Promise<void>
  stopGeneration: () => void
  regenerateLast: () => Promise<void>
}

const initialConv = createEmptyConversation()

export const useAiStore = create<AiStoreState>()((set, get) => ({
  hydrated: false,
  config: DEFAULT_AI_CONFIG,
  conversations: [initialConv],
  activeConversationId: initialConv.id,
  skills: [],
  isStreaming: false,
  pendingApprovals: [],
  attachedContexts: [],
  warnings: [],

  hydrate: async app => {
    pluginAppRef = app
    try {
      const [savedConfig, savedConvs, savedActiveId] = await Promise.all([
        app.config.get<Partial<AiConfigFile>>(CONFIG_FILE_NAME),
        app.storage.get<AiConversation[]>(CONVERSATIONS_STORAGE_KEY),
        app.storage.get<string>(ACTIVE_CONVERSATION_KEY),
      ])

      const mergedConfig: AiConfigFile = {
        ...DEFAULT_AI_CONFIG,
        ...(savedConfig ?? {}),
        providers:
          savedConfig?.providers && savedConfig.providers.length > 0
            ? savedConfig.providers
            : DEFAULT_AI_CONFIG.providers,
        mcpServers: savedConfig?.mcpServers ?? [],
        disabledSkills: savedConfig?.disabledSkills ?? [],
      }

      const convs =
        savedConvs && savedConvs.length > 0
          ? savedConvs
          : [createEmptyConversation()]
      const activeId =
        savedActiveId && convs.some(c => c.id === savedActiveId)
          ? savedActiveId
          : (convs[0]?.id ?? createEmptyConversation().id)

      const skills = await loadAllSkills(app, mergedConfig.disabledSkills)

      set({
        hydrated: true,
        config: mergedConfig,
        conversations: convs,
        activeConversationId: activeId,
        skills,
      })
    } catch {
      const skills = await loadAllSkills(app, DEFAULT_AI_CONFIG.disabledSkills)
      set({ hydrated: true, skills })
    }
  },

  refreshSkills: async () => {
    const skills = await loadAllSkills(
      pluginAppRef,
      get().config.disabledSkills
    )
    set({ skills })
  },

  updateConfig: async updater => {
    const nextConfig = updater(get().config)
    set({ config: nextConfig })
    if (pluginAppRef) {
      await pluginAppRef.config.set(CONFIG_FILE_NAME, nextConfig)
    }
    const skills = await loadAllSkills(pluginAppRef, nextConfig.disabledSkills)
    set({ skills })
  },

  setAttachedContexts: contexts => set({ attachedContexts: contexts }),

  removeAttachedContext: id =>
    set(state => ({
      attachedContexts: state.attachedContexts.filter(c => c.id !== id),
    })),

  createConversation: () => {
    const conv = createEmptyConversation()
    set(state => {
      const next = [conv, ...state.conversations].slice(0, MAX_CONVERSATIONS)
      scheduleConversationsSave(next, conv.id)
      return {
        conversations: next,
        activeConversationId: conv.id,
      }
    })
    return conv.id
  },

  selectConversation: id => {
    set(state => {
      scheduleConversationsSave(state.conversations, id)
      return { activeConversationId: id }
    })
  },

  deleteConversation: id => {
    set(state => {
      const remaining = state.conversations.filter(c => c.id !== id)
      const nextConvs =
        remaining.length > 0 ? remaining : [createEmptyConversation()]
      const nextActive =
        state.activeConversationId === id
          ? (nextConvs[0]?.id ?? '')
          : state.activeConversationId
      scheduleConversationsSave(nextConvs, nextActive)
      return {
        conversations: nextConvs,
        activeConversationId: nextActive,
      }
    })
  },

  renameConversation: (id, title) => {
    const trimmed = title.trim()
    if (!trimmed) return
    set(state => {
      const next = state.conversations.map(c =>
        c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c
      )
      scheduleConversationsSave(next, state.activeConversationId)
      return { conversations: next }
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

  sendMessage: async (rawText, extraContexts) => {
    const text = rawText.trim()
    if (!text || get().isStreaming) return

    const state = get()
    const convId = state.activeConversationId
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

    const activeProvider = state.config.providers.find(
      p => p.id === state.config.activeProviderId && p.enabled
    ) ??
      state.config.providers.find(p => p.enabled) ??
      DEFAULT_AI_CONFIG.providers[0] ?? {
        id: 'mock-demo',
        name: '内置演示引擎 (Mock)',
        protocol: 'mock' as const,
        baseUrl: '',
        apiKey: '',
        model: 'mock-copilot-v1',
        enabled: true,
        supportsReasoning: true,
      }

    const historySnapshot = [...conv.messages, userMsg]
    const updatedTitle =
      conv.messages.length === 0 ? deriveTitle(text) : conv.title

    set(prev => ({
      isStreaming: true,
      warnings: [],
      conversations: prev.conversations.map(c =>
        c.id === conv.id
          ? {
              ...c,
              title: updatedTitle,
              providerId: activeProvider.id,
              model: activeProvider.model,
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
      await runAiTurn({
        app: pluginAppRef,
        provider: activeProvider,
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
    } catch (error) {
      const aborted =
        error instanceof DOMException && error.name === 'AbortError'
      patchAssistant(msg => ({
        ...msg,
        status: aborted ? 'aborted' : 'error',
        error: aborted
          ? undefined
          : error instanceof Error
            ? error.message
            : String(error),
      }))
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null
      }
      set({ isStreaming: false })
      scheduleConversationsSave(get().conversations, get().activeConversationId)
    }
  },

  regenerateLast: async () => {
    const state = get()
    if (state.isStreaming) return
    const conv = state.conversations.find(
      c => c.id === state.activeConversationId
    )
    if (!conv || conv.messages.length === 0) return

    const lastUserIdx = [...conv.messages]
      .reverse()
      .findIndex(m => m.role === 'user')
    if (lastUserIdx === -1) return

    const idx = conv.messages.length - 1 - lastUserIdx
    const lastUser = conv.messages[idx]
    if (!lastUser) return

    set(prev => ({
      conversations: prev.conversations.map(c =>
        c.id === conv.id ? { ...c, messages: c.messages.slice(0, idx) } : c
      ),
    }))

    await get().sendMessage(lastUser.content, lastUser.contextChips)
  },
}))

export function resetAiSessionApprovalsForTest(): void {
  sessionApprovedTools.clear()
}
