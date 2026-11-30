import type {
  AiConfigFile,
  AiModelCapabilities,
  AiModelEntry,
  AiModelRef,
  AiProviderConfig,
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

function createDemoProviderTemplate(): Omit<AiProviderConfig, 'id'> {
  return {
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
  createDemoProviderTemplate(),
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
      ...createDemoProviderTemplate(),
    },
  ],
  mcpServers: [],
  disabledSkills: [],
}
