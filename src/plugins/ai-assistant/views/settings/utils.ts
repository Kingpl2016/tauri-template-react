import type { AiProviderConfig } from '../../types'

export interface ProviderTestResult {
  ok: boolean
  message: string
  latencyMs?: number
}

export function isProviderReady(provider: AiProviderConfig): boolean {
  return (
    provider.protocol === 'mock' ||
    provider.protocol === 'ollama' ||
    provider.apiKey.trim().length > 0
  )
}

export function getEndpointPreview(provider: AiProviderConfig): string {
  const base = provider.baseUrl.trim().replace(/\/+$/, '')
  if (provider.protocol === 'anthropic') {
    return `${base || 'https://api.anthropic.com'}/v1/messages`
  }
  if (provider.protocol === 'google') {
    return `${base || 'https://generativelanguage.googleapis.com'}/v1beta/models/...`
  }
  if (provider.protocol === 'ollama') {
    const clean = (base || 'http://localhost:11434').replace(/\/v1$/, '')
    return `${clean}/v1/chat/completions`
  }
  return `${base || 'https://api.openai.com/v1'}/chat/completions`
}
