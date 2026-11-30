import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateText, type LanguageModel } from 'ai'
import type { AiModelEntry, AiProviderConfig } from '../types'
import { formatNetworkOrCorsError } from './mcp-manager'
import { createModelEntry } from './model-catalog'

export function createLanguageModel(
  provider: AiProviderConfig,
  modelId: string
): LanguageModel {
  const apiKey = provider.apiKey.trim()
  const baseURL = provider.baseUrl.trim()
  const customHeaders = provider.headers

  switch (provider.protocol) {
    case 'anthropic': {
      const anthropic = createAnthropic({
        apiKey,
        baseURL: baseURL || undefined,
        headers: {
          'anthropic-dangerous-direct-browser-access': 'true',
          ...(customHeaders ?? {}),
        },
      })
      return anthropic(modelId)
    }
    case 'google': {
      const google = createGoogleGenerativeAI({
        apiKey,
        baseURL: baseURL || undefined,
        headers: customHeaders,
      })
      return google(modelId)
    }
    case 'ollama': {
      const normalized = (baseURL || 'http://localhost:11434').replace(
        /\/+$/,
        ''
      )
      const ollamaV1 = normalized.endsWith('/v1')
        ? normalized
        : `${normalized}/v1`
      const compat = createOpenAICompatible({
        name: provider.id || 'ollama',
        baseURL: ollamaV1,
        apiKey: apiKey || 'ollama',
        headers: customHeaders,
        includeUsage: true,
      })
      return compat.chatModel(modelId)
    }
    case 'openai-compatible':
    default: {
      const compat = createOpenAICompatible({
        name: provider.id || 'openai-compatible',
        baseURL: baseURL || 'https://api.openai.com/v1',
        apiKey: apiKey || 'no-key',
        headers: customHeaders,
        includeUsage: true,
      })
      return compat.chatModel(modelId)
    }
  }
}

async function fetchModelsJson<T>(
  url: string,
  headers?: Record<string, string>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const resp = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15000),
    })
    if (!resp.ok) {
      return {
        ok: false,
        error: `拉取失败 (${resp.status} ${resp.statusText})`,
      }
    }
    return { ok: true, data: (await resp.json()) as T }
  } catch (error) {
    return {
      ok: false,
      error: formatNetworkOrCorsError(error, url),
    }
  }
}

export async function fetchProviderModels(
  provider: AiProviderConfig
): Promise<{ ok: boolean; models: AiModelEntry[]; error?: string }> {
  if (provider.protocol === 'mock') {
    return {
      ok: true,
      models: [createModelEntry('mock-copilot-v1', { source: 'preset' })],
    }
  }

  if (provider.protocol === 'ollama') {
    const base = (provider.baseUrl.trim() || 'http://localhost:11434')
      .replace(/\/+$/, '')
      .replace(/\/v1$/, '')
    const res = await fetchModelsJson<{ models?: { name?: string }[] }>(
      `${base}/api/tags`,
      provider.headers
    )
    if (!res.ok) {
      return { ok: false, models: [], error: res.error }
    }
    const entries = (res.data.models ?? [])
      .map(item => item.name?.trim())
      .filter((id): id is string => Boolean(id))
      .map(id => createModelEntry(id, { source: 'fetched' }))
    return { ok: true, models: entries }
  }

  if (provider.protocol !== 'openai-compatible') {
    return {
      ok: true,
      models: provider.models,
    }
  }

  const base = (provider.baseUrl.trim() || 'https://api.openai.com/v1').replace(
    /\/+$/,
    ''
  )
  const headers: Record<string, string> = { ...(provider.headers ?? {}) }
  if (provider.apiKey.trim()) {
    headers.Authorization = `Bearer ${provider.apiKey.trim()}`
  }
  const res = await fetchModelsJson<{
    data?: { id?: string }[]
    models?: { name?: string }[]
  }>(`${base}/models`, headers)
  if (!res.ok) {
    return { ok: false, models: [], error: res.error }
  }
  const ids = (res.data.data ?? [])
    .map(item => item.id?.trim())
    .filter((id): id is string => Boolean(id))
  const unique = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b))
  return {
    ok: true,
    models: unique.map(id => createModelEntry(id, { source: 'fetched' })),
  }
}

export async function testProviderConnection(
  provider: AiProviderConfig,
  modelId?: string
): Promise<{ ok: boolean; message: string; latencyMs?: number }> {
  if (provider.protocol === 'mock') {
    return {
      ok: true,
      message: '内置 Mock 演示引擎已就绪（无需 API Key）',
      latencyMs: 1,
    }
  }
  const targetModel =
    modelId?.trim() ||
    provider.models.find(m => m.enabled)?.id ||
    provider.models[0]?.id ||
    ''
  if (!targetModel) {
    return { ok: false, message: '请先添加并启用至少一个模型' }
  }
  if (
    provider.protocol !== 'openai-compatible' &&
    provider.protocol !== 'ollama' &&
    !provider.apiKey.trim()
  ) {
    return { ok: false, message: '请填写 API Key' }
  }

  const startedAt = Date.now()
  try {
    const model = createLanguageModel(provider, targetModel)
    const res = await generateText({
      model,
      prompt: 'Reply with OK',
      maxOutputTokens: 16,
      abortSignal: AbortSignal.timeout(15000),
    })
    const latencyMs = Math.max(1, Date.now() - startedAt)
    return {
      ok: true,
      latencyMs,
      message: `连接成功 (${targetModel} · ${latencyMs}ms): ${res.text.slice(0, 40) || 'OK'}`,
    }
  } catch (error) {
    return {
      ok: false,
      message: formatNetworkOrCorsError(error, provider.baseUrl),
    }
  }
}
