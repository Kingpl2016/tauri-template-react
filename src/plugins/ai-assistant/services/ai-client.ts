import {
  generateText,
  stepCountIs,
  streamText,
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
import { runMockTurn } from './mock-engine'
import {
  createLanguageModel,
  fetchProviderModels,
  testProviderConnection,
} from './provider-client'
import { buildSkillsPromptSection } from './skills-manager'
import { createThinkStreamParser } from './think-parser'

export { fetchProviderModels, testProviderConnection }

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
  system?: string,
  abortSignal?: AbortSignal
): Promise<string> {
  if (provider.protocol === 'mock') {
    return `[Mock 补全] ${prompt.slice(0, 120)}`
  }
  const model = createLanguageModel(provider, modelId)
  const res = await generateText({
    model,
    system,
    prompt,
    abortSignal,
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
