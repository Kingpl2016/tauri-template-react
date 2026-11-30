import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import {
  generateText,
  stepCountIs,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type Tool,
} from 'ai'
import type { PluginApp } from '@app/plugin'
import type {
  AiConfigFile,
  AiContextItem,
  AiMessage,
  AiModelEntry,
  AiProviderConfig,
  AiTokenUsage,
  ParsedSkill,
} from '../types'
import { buildAppAndSkillTools } from '../tools/app-tools'
import {
  collectActiveMcpTools,
  formatNetworkOrCorsError,
  type ApprovalGateFn,
  type ToolLifecycleReporter,
} from './mcp-manager'
import { createModelEntry } from './model-catalog'
import { buildSkillsPromptSection } from './skills-manager'
import { createThinkStreamParser } from './think-parser'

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
    const url = `${base}/api/tags`
    try {
      const resp = await fetch(url, { headers: provider.headers })
      if (!resp.ok) {
        return {
          ok: false,
          models: [],
          error: `拉取失败 (${resp.status} ${resp.statusText})`,
        }
      }
      const json = (await resp.json()) as {
        models?: { name?: string }[]
      }
      const entries = (json.models ?? [])
        .map(item => item.name?.trim())
        .filter((id): id is string => Boolean(id))
        .map(id => createModelEntry(id, { source: 'fetched' }))
      return { ok: true, models: entries }
    } catch (error) {
      return {
        ok: false,
        models: [],
        error: formatNetworkOrCorsError(error, url),
      }
    }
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
  const url = `${base}/models`
  try {
    const headers: Record<string, string> = { ...(provider.headers ?? {}) }
    if (provider.apiKey.trim()) {
      headers.Authorization = `Bearer ${provider.apiKey.trim()}`
    }
    const resp = await fetch(url, { headers })
    if (!resp.ok) {
      return {
        ok: false,
        models: [],
        error: `拉取失败 (${resp.status} ${resp.statusText})`,
      }
    }
    const json = (await resp.json()) as {
      data?: { id?: string }[]
      models?: { name?: string }[]
    }
    const ids = (json.data ?? [])
      .map(item => item.id?.trim())
      .filter((id): id is string => Boolean(id))
    const unique = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b))
    return {
      ok: true,
      models: unique.map(id => createModelEntry(id, { source: 'fetched' })),
    }
  } catch (error) {
    return {
      ok: false,
      models: [],
      error: formatNetworkOrCorsError(error, url),
    }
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

function buildSystemPrompt(
  config: AiConfigFile,
  skills: readonly ParsedSkill[],
  extraContexts: readonly AiContextItem[]
): string {
  const sections = [
    config.systemPrompt.trim(),
    '你运行在桌面微插件工作区的右侧副驾中，可以通过内置工具查看和控制软件界面、命令、插件服务，以及接入的 MCP 工具。',
    buildSkillsPromptSection(skills),
  ].filter(Boolean)

  if (extraContexts.length > 0) {
    sections.push(
      '## 当前附带工作区上下文\n' +
        extraContexts
          .map(
            ctx =>
              `### @${ctx.title} (来源: ${ctx.pluginId})\n\`\`\`\n${ctx.content.slice(0, 8000)}\n\`\`\``
          )
          .join('\n\n')
    )
  }

  return sections.join('\n\n')
}

function toModelMessages(history: readonly AiMessage[]): ModelMessage[] {
  return history
    .filter(m => m.content.trim().length > 0)
    .map(m => ({
      role: m.role,
      content: m.content,
    }))
}

async function sleepChunk(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

async function runMockTurn(params: {
  userText: string
  app: PluginApp | null
  tools: Record<string, Tool>
  enableThinking: boolean
  signal: AbortSignal
  onReasoningDelta: (delta: string) => void
  onTextDelta: (delta: string) => void
  onFinish: (usage?: AiTokenUsage) => void
}) {
  const lower = params.userText.toLowerCase()
  const execTool = async (name: string, input: Record<string, unknown>) => {
    const target = params.tools[name]
    if (!target || typeof target.execute !== 'function') return null
    return target.execute(input as never, {
      toolCallId: `mock-${name}-${Date.now()}`,
      messages: [],
      abortSignal: params.signal,
      context: {},
    })
  }

  if (params.enableThinking) {
    const thoughts = [
      '1. 解析用户意图，检查是否涉及软件控制、Skill 读取或代码分析。\n',
      '2. 已就绪本地工具集：app_get_state / app_set_ui / app_execute_command / skill_read。\n',
    ]
    for (const part of thoughts) {
      await sleepChunk(90, params.signal)
      params.onReasoningDelta(part)
    }
  }

  let reply = ''
  if (/深色|暗色|dark/.test(lower)) {
    await execTool('app_set_ui', { theme: 'dark' })
    reply =
      '已为你将软件切换为 **深色主题**。你还可以随时让我恢复浅色主题或切换画布风格。'
  } else if (/浅色|亮色|light/.test(lower)) {
    await execTool('app_set_ui', { theme: 'light' })
    reply = '已为你切换回 **浅色主题**。'
  } else if (/专注|focus/.test(lower)) {
    await execTool('app_set_ui', { focusMode: true })
    reply =
      '已进入 **专注模式**，两侧边栏与状态栏已收起（可按快捷键退出或让我帮你关闭）。'
  } else if (/设置|preferences|config/.test(lower)) {
    await execTool('app_execute_command', { commandId: 'open-preferences' })
    reply = '已执行 `open-preferences` 命令打开 **偏好设置**。'
  } else if (/状态|插件|命令|state|command/.test(lower)) {
    const state = await execTool('app_get_state', {})
    const commands = await execTool('app_list_commands', {})
    const cmdCount = Array.isArray(commands) ? commands.length : 0
    reply = `已完成软件状态扫描：\n\n- 当前可用命令数：**${cmdCount}**\n- 布局快照：\n\n\`\`\`json\n${JSON.stringify(state, null, 2)}\n\`\`\`\n\n你可以直接让我执行任意命令，或在「偏好设置 → AI 助手」配置真实模型 API / MCP 服务。`
  } else {
    const skillRead = await execTool('skill_read', { name: 'app-controller' })
    const hasSkill = Boolean(skillRead && !('error' in (skillRead as object)))
    reply = [
      `当前运行在 **内置 Mock 演示引擎**${hasSkill ? '（已演示自动加载 `app-controller` Skill）' : ''}。`,
      '',
      '你可以直接试试让 AI 控制软件：',
      '- 「切换到深色模式」',
      '- 「查看当前软件状态和可用命令」',
      '- 「帮我打开偏好设置」',
      '',
      '```ts',
      '// 未来新插件只需在 services.provide 补充 JSON Schema 即可自动成为 AI Tool',
      "app.services.provide('demo:action', handler, {",
      "  description: '执行业务插件动作',",
      "  inputSchema: { type: 'object', properties: { query: { type: 'string' } } }",
      '})',
      '```',
    ].join('\n')
  }

  const chunkSize = 10
  for (let i = 0; i < reply.length; i += chunkSize) {
    await sleepChunk(18, params.signal)
    params.onTextDelta(reply.slice(i, i + chunkSize))
  }

  params.onFinish({
    inputTokens: Math.max(120, params.userText.length * 2),
    outputTokens: Math.max(60, Math.round(reply.length / 3)),
    totalTokens: Math.max(
      180,
      params.userText.length * 2 + Math.round(reply.length / 3)
    ),
  })
}

export interface RunAiTurnParams {
  app: PluginApp | null
  provider: AiProviderConfig
  modelId: string
  config: AiConfigFile
  skills: readonly ParsedSkill[]
  history: readonly AiMessage[]
  extraContexts: readonly AiContextItem[]
  signal: AbortSignal
  gateApproval: ApprovalGateFn
  reportTool: ToolLifecycleReporter
  onReasoningDelta: (delta: string) => void
  onTextDelta: (delta: string) => void
  onWarning: (warning: string) => void
  onFinish: (usage?: AiTokenUsage) => void
}

export async function runAiTurn(params: RunAiTurnParams): Promise<void> {
  const appTools = params.app
    ? buildAppAndSkillTools({
        app: params.app,
        skills: params.skills,
        autoApproveSafeUi: params.config.autoApproveSafeUi,
        autoApproveCommands: params.config.autoApproveCommands,
        gateApproval: params.gateApproval,
        reportTool: params.reportTool,
      })
    : {}

  const mcp = await collectActiveMcpTools(
    params.config.mcpServers,
    params.gateApproval,
    params.reportTool
  )

  for (const w of mcp.warnings) {
    params.onWarning(w)
  }

  const mergedTools: Record<string, Tool> = {
    ...appTools,
    ...mcp.tools,
  }

  try {
    if (params.provider.protocol === 'mock') {
      const lastUser = [...params.history]
        .reverse()
        .find(m => m.role === 'user')
      await runMockTurn({
        userText: lastUser?.content ?? '',
        app: params.app,
        tools: mergedTools,
        enableThinking: params.config.enableThinking,
        signal: params.signal,
        onReasoningDelta: params.onReasoningDelta,
        onTextDelta: params.onTextDelta,
        onFinish: params.onFinish,
      })
      return
    }

    const model = createLanguageModel(params.provider, params.modelId)
    const system = buildSystemPrompt(
      params.config,
      params.skills,
      params.extraContexts
    )
    const messages = toModelMessages(params.history)

    const result = streamText({
      model,
      system,
      messages,
      tools: mergedTools,
      stopWhen: stepCountIs(8),
      temperature: params.config.temperature,
      abortSignal: params.signal,
    })

    const thinkParser = createThinkStreamParser()
    let usage: AiTokenUsage | undefined

    for await (const part of result.fullStream) {
      if (params.signal.aborted) break

      switch (part.type) {
        case 'reasoning-delta':
          if (part.text) params.onReasoningDelta(part.text)
          break

        case 'text-delta': {
          if (!part.text) break
          const parsed = thinkParser.push(part.text)
          if (parsed.reasoningDelta) {
            params.onReasoningDelta(parsed.reasoningDelta)
          }
          if (parsed.textDelta) {
            params.onTextDelta(parsed.textDelta)
          }
          break
        }

        case 'error':
          throw part.error instanceof Error
            ? part.error
            : new Error(String(part.error))

        case 'finish':
          usage = {
            inputTokens: part.totalUsage?.inputTokens,
            outputTokens: part.totalUsage?.outputTokens,
            totalTokens: part.totalUsage?.totalTokens,
          }
          break

        default:
          break
      }
    }

    const tail = thinkParser.flush()
    if (tail.reasoningDelta) params.onReasoningDelta(tail.reasoningDelta)
    if (tail.textDelta) params.onTextDelta(tail.textDelta)

    params.onFinish(usage)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new Error(formatNetworkOrCorsError(error, params.provider.baseUrl))
  } finally {
    await mcp.cleanup()
  }
}

export async function runSimpleCompletion(
  provider: AiProviderConfig,
  modelId: string,
  prompt: string,
  system?: string
): Promise<string> {
  if (provider.protocol === 'mock') {
    return `[Mock 补全] ${prompt.slice(0, 120)}`
  }
  const model = createLanguageModel(provider, modelId)
  const res = await generateText({
    model,
    system,
    prompt,
  })
  return res.text
}

/**
 * Headless structured JSON completion for domain/industry plugins (`ai:structured`).
 */
export async function runStructuredCompletion(
  provider: AiProviderConfig,
  modelId: string,
  prompt: string,
  schema: Record<string, unknown>,
  system?: string
): Promise<unknown> {
  if (provider.protocol === 'mock') {
    return {
      mock: true,
      modelId,
      summary: prompt.slice(0, 120),
      schemaKeys: Object.keys(
        (schema.properties as Record<string, unknown> | undefined) ?? {}
      ),
    }
  }

  const schemaSystem = [
    system?.trim(),
    'You MUST respond with valid raw JSON matching the following JSON Schema. Do not wrap in markdown fences or add explanations.',
    JSON.stringify(schema),
  ]
    .filter(Boolean)
    .join('\n\n')

  const model = createLanguageModel(provider, modelId)
  const res = await generateText({
    model,
    system: schemaSystem,
    prompt,
    temperature: 0.1,
  })

  const raw = res.text.trim()
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw)
  const jsonText = (fenced?.[1] ?? raw).trim()
  return JSON.parse(jsonText) as unknown
}
