import type { Tool } from 'ai'
import type { PluginApp } from '@app/plugin'
import type { AiTokenUsage } from '../types'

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

export async function runMockTurn(params: {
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
