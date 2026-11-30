import type {
  AiConfigFile,
  AiModelCapabilities,
  AiModelEntry,
  AiModelRef,
  AiModelRole,
  AiProviderConfig,
  LegacyAiProviderConfig,
  ResolvedModelTarget,
} from '../types'

export function makeModelRef(providerId: string, modelId: string): AiModelRef {
  return `${providerId}::${modelId}`
}

export function parseModelRef(
  ref: string | undefined | null
): { providerId: string; modelId: string } | null {
  if (!ref) return null
  const sep = ref.indexOf('::')
  if (sep <= 0 || sep === ref.length - 2) return null
  return {
    providerId: ref.slice(0, sep),
    modelId: ref.slice(sep + 2),
  }
}

/**
 * Infers capability badges, vendor group, and approximate context window
 * from standard model identifiers (used for fetched & custom models).
 */
export function inferModelMetadata(modelId: string): {
  group: string
  capabilities: AiModelCapabilities
  contextWindow?: number
} {
  const lower = modelId.toLowerCase()

  let group = 'Other'
  if (lower.includes('deepseek')) group = 'DeepSeek'
  else if (lower.includes('claude')) group = 'Claude'
  else if (lower.includes('gemini')) group = 'Gemini'
  else if (
    lower.includes('gpt-') ||
    /^o[134](-|$)/.test(lower) ||
    lower.includes('/o1') ||
    lower.includes('/o3') ||
    lower.includes('/o4')
  ) {
    group = 'OpenAI'
  } else if (lower.includes('qwen') || lower.includes('qwq')) group = 'Qwen'
  else if (lower.includes('llama')) group = 'Llama'
  else if (lower.includes('mistral') || lower.includes('codestral')) {
    group = 'Mistral'
  } else if (lower.includes('mock')) group = 'Demo'

  const reasoning =
    /(reasoner|r1|qwq|thinking|claude-3-7|claude-sonnet-4|claude-opus-4|gemini-2\.5|\bo[134](-|\b))/i.test(
      lower
    )

  const vision =
    /(gpt-4o|gpt-4\.1|gpt-5|claude-3|claude-sonnet-4|claude-opus-4|gemini-|vl|vision|pixtral)/i.test(
      lower
    )

  const tools =
    !/(embedding|rerank|whisper|tts|dall-e|flux|stable-diffusion)/i.test(lower)

  let contextWindow: number | undefined
  if (lower.includes('gemini-2.5') || lower.includes('gemini-1.5')) {
    contextWindow = 1_000_000
  } else if (lower.includes('claude')) {
    contextWindow = 200_000
  } else if (
    lower.includes('deepseek') ||
    lower.includes('gpt-4o') ||
    lower.includes('gpt-4.1') ||
    lower.includes('o3') ||
    lower.includes('o4')
  ) {
    contextWindow = 128_000
  } else if (lower.includes('qwen')) {
    contextWindow = 64_000
  }

  return {
    group,
    capabilities: { reasoning, vision, tools },
    contextWindow,
  }
}

export function createModelEntry(
  id: string,
  overrides: Partial<AiModelEntry> = {}
): AiModelEntry {
  const inferred = inferModelMetadata(id)
  return {
    id,
    displayName: overrides.displayName,
    group: overrides.group ?? inferred.group,
    enabled: overrides.enabled ?? true,
    capabilities: {
      ...inferred.capabilities,
      ...(overrides.capabilities ?? {}),
    },
    contextWindow: overrides.contextWindow ?? inferred.contextWindow,
    source: overrides.source ?? 'preset',
  }
}

export const PROVIDER_PRESET_TEMPLATES: Omit<AiProviderConfig, 'id'>[] = [
  {
    name: 'DeepSeek',
    subtitle: '高性价比中文推理与编程模型',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('deepseek-chat', {
        group: 'DeepSeek',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: false, tools: true },
      }),
      createModelEntry('deepseek-reasoner', {
        group: 'DeepSeek',
        contextWindow: 128_000,
        capabilities: { reasoning: true, vision: false, tools: true },
      }),
    ],
  },
  {
    name: 'OpenAI',
    subtitle: 'GPT-4o / GPT-4.1 / o4-mini 系列',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('gpt-4.1', {
        group: 'OpenAI',
        contextWindow: 1_000_000,
        capabilities: { reasoning: false, vision: true, tools: true },
      }),
      createModelEntry('gpt-4o', {
        group: 'OpenAI',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: true, tools: true },
      }),
      createModelEntry('gpt-4o-mini', {
        group: 'OpenAI',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: true, tools: true },
      }),
      createModelEntry('o4-mini', {
        group: 'OpenAI',
        contextWindow: 200_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
    ],
  },
  {
    name: 'Anthropic Claude',
    subtitle: 'Claude Sonnet 4 / 3.7 系列',
    protocol: 'anthropic',
    baseUrl: '',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('claude-sonnet-4-20250514', {
        group: 'Claude',
        contextWindow: 200_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
      createModelEntry('claude-3-7-sonnet-20250219', {
        group: 'Claude',
        contextWindow: 200_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
      createModelEntry('claude-3-5-haiku-20241022', {
        group: 'Claude',
        contextWindow: 200_000,
        enabled: false,
        capabilities: { reasoning: false, vision: true, tools: true },
      }),
    ],
  },
  {
    name: 'Google Gemini',
    subtitle: 'Gemini 2.5 Flash / Pro 系列',
    protocol: 'google',
    baseUrl: '',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('gemini-2.5-flash', {
        group: 'Gemini',
        contextWindow: 1_000_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
      createModelEntry('gemini-2.5-pro', {
        group: 'Gemini',
        contextWindow: 1_000_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
    ],
  },
  {
    name: 'OpenRouter',
    subtitle: '统一路由 200+ 云端主流模型',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('anthropic/claude-sonnet-4', {
        group: 'Claude',
        contextWindow: 200_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
      createModelEntry('deepseek/deepseek-chat', {
        group: 'DeepSeek',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: false, tools: true },
      }),
      createModelEntry('google/gemini-2.5-flash', {
        group: 'Gemini',
        contextWindow: 1_000_000,
        capabilities: { reasoning: true, vision: true, tools: true },
      }),
    ],
  },
  {
    name: 'SiliconFlow (硅基流动)',
    subtitle: '国内高速 DeepSeek / Qwen 聚合端点',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('deepseek-ai/DeepSeek-V3', {
        group: 'DeepSeek',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: false, tools: true },
      }),
      createModelEntry('deepseek-ai/DeepSeek-R1', {
        group: 'DeepSeek',
        contextWindow: 128_000,
        capabilities: { reasoning: true, vision: false, tools: true },
      }),
      createModelEntry('Qwen/Qwen2.5-72B-Instruct', {
        group: 'Qwen',
        contextWindow: 128_000,
        capabilities: { reasoning: false, vision: false, tools: true },
      }),
    ],
  },
  {
    name: 'Ollama (本地)',
    subtitle: '本地私有模型（自动探测 /api/tags）',
    protocol: 'ollama',
    baseUrl: 'http://localhost:11434',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('qwen2.5-coder:14b', {
        group: 'Qwen',
        contextWindow: 32_000,
        capabilities: { reasoning: false, vision: false, tools: true },
      }),
      createModelEntry('deepseek-r1:14b', {
        group: 'DeepSeek',
        contextWindow: 64_000,
        capabilities: { reasoning: true, vision: false, tools: false },
      }),
    ],
  },
  {
    name: 'OpenAI 兼容中转',
    subtitle: 'OneAPI / NewAPI / LM Studio / vLLM',
    protocol: 'openai-compatible',
    baseUrl: 'http://localhost:1234/v1',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('gpt-4o-mini', {
        group: 'OpenAI',
        capabilities: { reasoning: false, vision: true, tools: true },
      }),
    ],
  },
  {
    name: '内置演示引擎',
    subtitle: '免 Key 体验软件控制、思维链与流式回复',
    protocol: 'mock',
    baseUrl: '',
    apiKey: '',
    enabled: true,
    models: [
      createModelEntry('mock-copilot-v1', {
        group: 'Demo',
        contextWindow: 128_000,
        capabilities: { reasoning: true, vision: false, tools: true },
      }),
    ],
  },
]

export const DEFAULT_MOCK_MODEL_REF: AiModelRef = 'mock-demo::mock-copilot-v1'

export const DEFAULT_AI_CONFIG: AiConfigFile = {
  version: 2,
  roles: {
    chat: DEFAULT_MOCK_MODEL_REF,
    fast: DEFAULT_MOCK_MODEL_REF,
    reasoning: DEFAULT_MOCK_MODEL_REF,
    serviceDefault: DEFAULT_MOCK_MODEL_REF,
  },
  favoriteModels: [],
  systemPrompt:
    '你是高效精准的桌面工作区 AI 副驾。回答保持结构化与简洁，优先使用中文回复。',
  temperature: 0.3,
  enableThinking: true,
  autoApproveSafeUi: true,
  autoApproveCommands: false,
  autoTitleWithFastModel: false,
  providers: [
    {
      id: 'mock-demo',
      name: '内置演示引擎',
      subtitle: '免 Key 体验软件控制、思维链与流式回复',
      protocol: 'mock',
      baseUrl: '',
      apiKey: '',
      enabled: true,
      models: [
        createModelEntry('mock-copilot-v1', {
          group: 'Demo',
          contextWindow: 128_000,
          capabilities: { reasoning: true, vision: false, tools: true },
        }),
      ],
    },
  ],
  mcpServers: [],
  disabledSkills: [],
}

export function listEnabledModels(config: AiConfigFile): ResolvedModelTarget[] {
  const results: ResolvedModelTarget[] = []
  for (const provider of config.providers) {
    if (!provider.enabled) continue
    for (const model of provider.models) {
      if (!model.enabled) continue
      results.push({
        provider,
        model,
        ref: makeModelRef(provider.id, model.id),
      })
    }
  }
  return results
}

export function resolveModelTarget(
  config: AiConfigFile,
  refOrRole?: AiModelRef | AiModelRole | null
): ResolvedModelTarget | null {
  const lookupRef = (
    ref: string | undefined | null
  ): ResolvedModelTarget | null => {
    const parsed = parseModelRef(ref)
    if (!parsed) return null
    const provider = config.providers.find(
      p => p.id === parsed.providerId && p.enabled
    )
    if (!provider) return null
    const model =
      provider.models.find(m => m.id === parsed.modelId && m.enabled) ??
      provider.models.find(m => m.id === parsed.modelId)
    if (!model) return null
    return {
      provider,
      model,
      ref: makeModelRef(provider.id, model.id),
    }
  }

  if (refOrRole) {
    if (
      refOrRole === 'chat' ||
      refOrRole === 'fast' ||
      refOrRole === 'reasoning' ||
      refOrRole === 'serviceDefault'
    ) {
      const fromRole = lookupRef(config.roles[refOrRole])
      if (fromRole) return fromRole
    } else {
      const direct = lookupRef(refOrRole)
      if (direct) return direct
    }
  }

  const chatTarget = lookupRef(config.roles.chat)
  if (chatTarget) return chatTarget

  const enabled = listEnabledModels(config)
  if (enabled[0]) return enabled[0]

  const firstProvider = config.providers[0]
  const firstModel = firstProvider?.models[0]
  if (firstProvider && firstModel) {
    return {
      provider: firstProvider,
      model: firstModel,
      ref: makeModelRef(firstProvider.id, firstModel.id),
    }
  }
  return null
}

function migrateLegacyProvider(raw: LegacyAiProviderConfig): AiProviderConfig {
  const template = PROVIDER_PRESET_TEMPLATES.find(
    t => t.protocol === raw.protocol && t.name === raw.name
  )

  if (Array.isArray(raw.models) && raw.models.length > 0) {
    return {
      id: raw.id,
      name: raw.name,
      subtitle: raw.subtitle ?? template?.subtitle,
      protocol: raw.protocol,
      baseUrl: raw.baseUrl ?? '',
      apiKey: raw.apiKey ?? '',
      headers: raw.headers,
      enabled: raw.enabled ?? true,
      models: raw.models.map(m =>
        createModelEntry(m.id, {
          ...m,
          capabilities: m.capabilities,
        })
      ),
    }
  }

  // Legacy v1 -> v2 conversion: lift `model` + `recommendedModels` into `models[]`
  const seen = new Set<string>()
  const models: AiModelEntry[] = []

  const pushModel = (
    id: string,
    enabled: boolean,
    forceReasoning?: boolean
  ) => {
    const trimmed = id.trim()
    if (!trimmed || seen.has(trimmed)) return
    seen.add(trimmed)
    const entry = createModelEntry(trimmed, {
      enabled,
      source: 'preset',
    })
    if (typeof forceReasoning === 'boolean') {
      entry.capabilities.reasoning =
        forceReasoning || entry.capabilities.reasoning
    }
    models.push(entry)
  }

  if (raw.model) {
    pushModel(raw.model, true, raw.supportsReasoning)
  }
  for (const rec of raw.recommendedModels ?? []) {
    pushModel(rec, true)
  }
  if (models.length === 0 && template) {
    for (const preset of template.models) {
      models.push({ ...preset, capabilities: { ...preset.capabilities } })
    }
  }
  if (models.length === 0) {
    pushModel('gpt-4o-mini', true)
  }

  return {
    id: raw.id,
    name: raw.name,
    subtitle: raw.subtitle ?? template?.subtitle,
    protocol: raw.protocol,
    baseUrl: raw.baseUrl ?? '',
    apiKey: raw.apiKey ?? '',
    headers: raw.headers,
    enabled: raw.enabled ?? true,
    models,
  }
}

/**
 * Losslessly normalizes either v1 (`activeProviderId` + single `model`)
 * or v2 (`roles` + `providers[].models[]`) config files into `AiConfigFile`.
 */
export function migrateAiConfig(
  raw: Record<string, unknown> | null | undefined
): AiConfigFile {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_AI_CONFIG
  }

  const rawProviders = Array.isArray(raw.providers)
    ? (raw.providers as LegacyAiProviderConfig[])
    : []

  const providers =
    rawProviders.length > 0
      ? rawProviders.map(migrateLegacyProvider)
      : DEFAULT_AI_CONFIG.providers

  const firstRef: AiModelRef =
    providers[0] && providers[0].models[0]
      ? makeModelRef(providers[0].id, providers[0].models[0].id)
      : DEFAULT_MOCK_MODEL_REF

  let chatRef: AiModelRef = firstRef
  const rawRoles = raw.roles as
    Partial<Record<AiModelRole, AiModelRef>> | undefined

  if (rawRoles?.chat && parseModelRef(rawRoles.chat)) {
    chatRef = rawRoles.chat
  } else if (typeof raw.activeProviderId === 'string') {
    const activeProv = providers.find(p => p.id === raw.activeProviderId)
    const activeModel =
      activeProv?.models.find(m => m.enabled) ?? activeProv?.models[0]
    if (activeProv && activeModel) {
      chatRef = makeModelRef(activeProv.id, activeModel.id)
    }
  }

  const favoriteModels = Array.isArray(raw.favoriteModels)
    ? (raw.favoriteModels.filter(
        (x): x is AiModelRef =>
          typeof x === 'string' && Boolean(parseModelRef(x))
      ) as AiModelRef[])
    : []

  const config: AiConfigFile = {
    version: 2,
    roles: {
      chat: chatRef,
      fast: rawRoles?.fast ?? chatRef,
      reasoning: rawRoles?.reasoning ?? chatRef,
      serviceDefault: rawRoles?.serviceDefault ?? chatRef,
    },
    favoriteModels,
    systemPrompt:
      typeof raw.systemPrompt === 'string'
        ? raw.systemPrompt
        : DEFAULT_AI_CONFIG.systemPrompt,
    temperature:
      typeof raw.temperature === 'number'
        ? raw.temperature
        : DEFAULT_AI_CONFIG.temperature,
    enableThinking:
      typeof raw.enableThinking === 'boolean'
        ? raw.enableThinking
        : DEFAULT_AI_CONFIG.enableThinking,
    autoApproveSafeUi:
      typeof raw.autoApproveSafeUi === 'boolean'
        ? raw.autoApproveSafeUi
        : DEFAULT_AI_CONFIG.autoApproveSafeUi,
    autoApproveCommands:
      typeof raw.autoApproveCommands === 'boolean'
        ? raw.autoApproveCommands
        : DEFAULT_AI_CONFIG.autoApproveCommands,
    autoTitleWithFastModel:
      typeof raw.autoTitleWithFastModel === 'boolean'
        ? raw.autoTitleWithFastModel
        : DEFAULT_AI_CONFIG.autoTitleWithFastModel,
    providers,
    mcpServers: Array.isArray(raw.mcpServers)
      ? (raw.mcpServers as AiConfigFile['mcpServers'])
      : [],
    disabledSkills: Array.isArray(raw.disabledSkills)
      ? (raw.disabledSkills as string[])
      : [],
  }

  // Ensure chat role resolves to an existing model
  const resolvedChat = resolveModelTarget(config, config.roles.chat)
  if (resolvedChat) {
    config.roles.chat = resolvedChat.ref
  }

  return config
}

export function formatContextWindow(tokens?: number): string | null {
  if (!tokens || tokens <= 0) return null
  if (tokens >= 1_000_000) {
    return `${Math.round(tokens / 100_000) / 10}M`
  }
  return `${Math.round(tokens / 1000)}K`
}
