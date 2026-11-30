import type {
  AiConfigFile,
  AiModelRef,
  AiModelRole,
  ResolvedModelTarget,
} from '../types'
import { makeModelRef, parseModelRef } from './model-presets'

export {
  createModelEntry,
  DEFAULT_AI_CONFIG,
  inferModelMetadata,
  makeModelRef,
  PROVIDER_PRESET_TEMPLATES,
} from './model-presets'
export { migrateAiConfig } from './model-migration'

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

export function formatContextWindow(tokens?: number): string | null {
  if (!tokens || tokens <= 0) return null
  if (tokens >= 1_000_000) {
    return `${Math.round(tokens / 100_000) / 10}M`
  }
  return `${Math.round(tokens / 1000)}K`
}
