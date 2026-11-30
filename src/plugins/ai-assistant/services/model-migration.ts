import type {
  AiConfigFile,
  AiModelEntry,
  AiModelRef,
  AiModelRole,
  AiProviderConfig,
  LegacyAiProviderConfig,
} from '../types'
import {
  createModelEntry,
  DEFAULT_AI_CONFIG,
  DEFAULT_MOCK_MODEL_REF,
  makeModelRef,
  parseModelRef,
  PROVIDER_PRESET_TEMPLATES,
} from './model-presets'
import { resolveModelTarget } from './model-catalog'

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

  const resolvedChat = resolveModelTarget(config, config.roles.chat)
  if (resolvedChat) {
    config.roles.chat = resolvedChat.ref
  }

  return config
}
