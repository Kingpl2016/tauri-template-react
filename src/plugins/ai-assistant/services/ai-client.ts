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
import { buildSkillsPromptSection } from './skills-manager'
import { createThinkStreamParser } from './think-parser'

export function createLanguageModel(provider: AiProviderConfig): LanguageModel {
  const apiKey = provider.apiKey.trim()
  const baseURL = provider.baseUrl.trim()

  switch (provider.protocol) {
    case 'anthropic': {
      const anthropic = createAnthropic({
        apiKey,
        baseURL: baseURL || undefined,
        headers: {
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      })
      return anthropic(provider.model)
    }
    case 'google': {
      const google = createGoogleGenerativeAI({
        apiKey,
        baseURL: baseURL || undefined,
      })
      return google(provider.model)
    }
    case 'openai-compatible':
    default: {
      const compat = createOpenAICompatible({
        name: provider.id || 'openai-compatible',
        baseURL: baseURL || 'https://api.openai.com/v1',
        apiKey: apiKey || 'no-key',
        includeUsage: true,
      })
      return compat.chatModel(provider.model)
    }
  }
}

export async function fetchProviderModels(
  provider: AiProviderConfig
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  if (provider.protocol === 'mock') {
    return { ok: true, models: ['mock-copilot-v1'] }
  }
  if (provider.protocol !== 'openai-compatible') {
    return {
      ok: true,
      models: provider.recommendedModels ?? [provider.model].filter(Boolean),
    }
  }

  const base = (provider.baseUrl.trim() || 'https://api.openai.com/v1').replace(
    /\/+$/,
    ''
  )
  const url = `${base}/models`
  try {
    const headers: Record<string, string> = {}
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
      .map(item => item.id)
      .filter((id): id is string => Boolean(id && id.trim()))
      .slice(0, 40)
    return { ok: true, models: ids }
  } catch (error) {
    return {
      ok: false,
      models: [],
      error: formatNetworkOrCorsError(error, url),
    }
  }
}

export async function testProviderConnection(
  provider: AiProviderConfig
): Promise<{ ok: boolean; message: string }> {
  if (provider.protocol === 'mock') {
    return { ok: true, message: '内置 Mock 演示引擎已就绪（无需 API Key）' }
  }
  if (!provider.model.trim()) {
    return { ok: false, message: '请填写模型 ID' }
  }
  if (provider.protocol !== 'openai-compatible' && !provider.apiKey.trim()) {
    return { ok: false, message: '请填写 API Key' }
  }

  try {
    const model = createLanguageModel(provider)
    const res = await generateText({
      model,
      prompt: 'Reply with OK',
      maxOutputTokens: 16,
    })
    return {
      ok: true,
      message: `连接成功 (${provider.model}): ${res.text.slice(0, 40) || 'OK'}`,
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

    const model = createLanguageModel(params.provider)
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
  prompt: string,
  system?: string
): Promise<string> {
  if (provider.protocol === 'mock') {
    return `[Mock 补全] ${prompt.slice(0, 120)}`
  }
  const model = createLanguageModel(provider)
  const res = await generateText({
    model,
    system,
    prompt,
  })
  return res.text
}
