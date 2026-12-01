import { jsonSchema, tool, type Tool } from 'ai'
import { z } from 'zod'
import type { PluginApp } from '@app/plugin'
import type { AiToolCallRecord, ParsedSkill } from '../types'
import type {
  ApprovalGateFn,
  ToolLifecycleReporter,
} from '../services/mcp-manager'

export interface AppToolsContext {
  app: PluginApp
  skills: readonly ParsedSkill[]
  autoApproveSafeUi: boolean
  autoApproveCommands: boolean
  gateApproval: ApprovalGateFn
  reportTool: ToolLifecycleReporter
}

function makeCallId(prefix: string, provided?: string): string {
  return (
    provided ??
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  )
}

async function runWithLifecycle<TInput, TResult>(
  opts: {
    toolCallId?: string
    toolName: string
    displayName: string
    source: AiToolCallRecord['source']
    input: TInput
    requiresConfirmation: boolean
    approvalDescription: string
    gateApproval: ApprovalGateFn
    reportTool: ToolLifecycleReporter
  },
  fn: () => Promise<TResult> | TResult
): Promise<TResult | { denied: true; reason: string }> {
  const id = makeCallId(opts.source, opts.toolCallId)

  if (opts.requiresConfirmation) {
    const approved = await opts.gateApproval({
      toolCallId: id,
      toolName: opts.toolName,
      description: opts.approvalDescription,
      input: opts.input,
      source: opts.source,
      requiresConfirmation: true,
    })
    if (!approved) {
      opts.reportTool({
        id,
        toolName: opts.toolName,
        displayName: opts.displayName,
        input: opts.input,
        status: 'denied',
        error: '用户拒绝执行该操作',
        source: opts.source,
      })
      return { denied: true, reason: 'User denied tool execution' }
    }
  }

  opts.reportTool({
    id,
    toolName: opts.toolName,
    displayName: opts.displayName,
    input: opts.input,
    status: 'running',
    source: opts.source,
  })

  try {
    const output = await fn()
    opts.reportTool({
      id,
      toolName: opts.toolName,
      displayName: opts.displayName,
      input: opts.input,
      output,
      status: 'completed',
      source: opts.source,
    })
    return output
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    opts.reportTool({
      id,
      toolName: opts.toolName,
      displayName: opts.displayName,
      input: opts.input,
      error: message,
      status: 'error',
      source: opts.source,
    })
    throw error
  }
}

function sanitizeServiceToolName(serviceName: string): string {
  return `svc__${serviceName.replace(/[^a-zA-Z0-9_]+/g, '_')}`
}

/**
 * Builds built-in App Control tools, Level-2 `skill_read`, and dynamically discovered
 * third-party plugin service tools (`app.services.list()`).
 */
export function buildAppAndSkillTools(
  ctx: AppToolsContext
): Record<string, Tool> {
  const { app, skills, autoApproveSafeUi, autoApproveCommands } = ctx

  const tools: Record<string, Tool> = {
    app_get_state: tool({
      description:
        '读取当前桌面应用状态，包括左右侧边栏显隐、专注模式、主题、画布风格、页面列表、已加载插件及工作区共享上下文。',
      inputSchema: z.object({}),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_get_state',
            displayName: '读取软件当前状态',
            source: 'app',
            input,
            requiresConfirmation: false,
            approvalDescription: '读取桌面应用布局与插件状态',
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => ({
            layout: app.ui.layout.getState(),
            pages: app.ui.layout.listPages(),
            windows: app.ui.layout.listWindows(),
            plugins: app.plugins.list(),
            workspaceContext: app.state.sharedGet('ai:context') ?? null,
          })
        ),
    }),

    app_list_commands: tool({
      description:
        '列出桌面应用和所有已安装插件注册的可执行命令，支持按关键词过滤。',
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe('可选关键词，按命令 id、名称、描述或分组过滤'),
      }),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_list_commands',
            displayName: '检索软件可用命令',
            source: 'app',
            input,
            requiresConfirmation: false,
            approvalDescription: '查询可用命令列表',
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => {
            const all = app.commands.list()
            const q = input.query?.trim().toLowerCase()
            if (!q) return all
            return all.filter(
              c =>
                c.id.toLowerCase().includes(q) ||
                c.label.toLowerCase().includes(q) ||
                (c.description?.toLowerCase().includes(q) ?? false) ||
                (c.group?.toLowerCase().includes(q) ?? false)
            )
          }
        ),
    }),

    app_execute_command: tool({
      description:
        '执行软件内已注册的命令（先用 app_list_commands 获取准确 commandId）。',
      inputSchema: z.object({
        commandId: z.string().describe('要执行的命令 ID'),
      }),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_execute_command',
            displayName: `执行命令: ${input.commandId}`,
            source: 'app',
            input,
            requiresConfirmation: !autoApproveCommands,
            approvalDescription: `执行应用命令「${input.commandId}」`,
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          async () => app.commands.execute(input.commandId)
        ),
    }),

    app_set_ui: tool({
      description:
        '控制软件界面外观与布局：切换浅色/深色主题、画布风格（floating/flush）、开关左右侧边栏、专注模式或激活指定页面。',
      inputSchema: z.object({
        theme: z.enum(['light', 'dark', 'system']).optional(),
        canvasStyle: z.enum(['floating', 'flush']).optional(),
        leftSidebarVisible: z.boolean().optional(),
        rightSidebarVisible: z.boolean().optional(),
        focusMode: z.boolean().optional(),
        activatePage: z
          .object({
            target: z.enum(['main-content', 'right-sidebar']),
            key: z.string(),
          })
          .optional(),
      }),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_set_ui',
            displayName: '调整软件界面布局/主题',
            source: 'app',
            input,
            requiresConfirmation: !autoApproveSafeUi,
            approvalDescription: '调整软件界面主题或侧边栏布局',
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => {
            if (input.theme) app.ui.layout.setTheme(input.theme)
            if (input.canvasStyle) {
              app.ui.layout.setCanvasStyle(input.canvasStyle)
            }
            if (input.leftSidebarVisible === true) {
              app.ui.layout.openLeftSidebar()
            } else if (input.leftSidebarVisible === false) {
              app.ui.layout.closeLeftSidebar()
            }
            if (input.rightSidebarVisible === true) {
              app.ui.layout.openRightSidebar()
            } else if (input.rightSidebarVisible === false) {
              app.ui.layout.closeRightSidebar()
            }
            if (typeof input.focusMode === 'boolean') {
              app.ui.layout.setFocusMode(input.focusMode)
            }
            if (input.activatePage) {
              app.ui.layout.activatePage(
                input.activatePage.target,
                input.activatePage.key
              )
            }
            return { updated: true, state: app.ui.layout.getState() }
          }
        ),
    }),

    app_list_plugin_services: tool({
      description: '列出所有插件暴露的跨插件 RPC 服务及其参数说明。',
      inputSchema: z.object({}),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_list_plugin_services',
            displayName: '读取已注册插件服务',
            source: 'service',
            input,
            requiresConfirmation: false,
            approvalDescription: '查询插件服务注册表',
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => app.services.list().filter(svc => !svc.name.startsWith('ai:'))
        ),
    }),

    app_call_plugin_service: tool({
      description:
        '调用指定插件暴露的 RPC 服务（可先通过 app_list_plugin_services 查看契约）。',
      inputSchema: z.object({
        serviceName: z.string().describe('目标服务名称'),
        args: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('JSON 参数'),
      }),
      execute: async (input, { toolCallId }) => {
        const descriptor = app.services
          .list()
          .find(s => s.name === input.serviceName)
        return runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_call_plugin_service',
            displayName: `调用插件服务: ${input.serviceName}`,
            source: 'service',
            input,
            requiresConfirmation: descriptor?.requiresConfirmation ?? true,
            approvalDescription: `调用插件服务「${input.serviceName}」`,
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          async () => app.services.call(input.serviceName, input.args)
        )
      },
    }),

    app_notify: tool({
      description: '向用户发送一条软件内 Toast 通知消息。',
      inputSchema: z.object({
        message: z.string().describe('通知内容'),
        type: z.enum(['info', 'success', 'error']).optional(),
      }),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'app_notify',
            displayName: '发送应用通知',
            source: 'app',
            input,
            requiresConfirmation: false,
            approvalDescription: '显示应用 Toast 通知',
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => {
            app.toast(input.message, input.type ?? 'info')
            return { sent: true }
          }
        ),
    }),

    skill_read: tool({
      description:
        '按需读取指定 Agent Skill 的完整 SKILL.md 指令正文（渐进式披露 Level 2）。',
      inputSchema: z.object({
        name: z
          .string()
          .describe('Skill 名称（来自系统提示中的可用 Skills 列表）'),
      }),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: 'skill_read',
            displayName: `加载技能: ${input.name}`,
            source: 'skill',
            input,
            requiresConfirmation: false,
            approvalDescription: `读取技能 ${input.name}`,
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          () => {
            const target = skills.find(
              s =>
                s.enabled &&
                (s.name.toLowerCase() === input.name.toLowerCase() ||
                  s.dirName.toLowerCase() === input.name.toLowerCase())
            )
            if (!target) {
              return { error: `Skill "${input.name}" not found or disabled` }
            }
            return {
              name: target.name,
              description: target.description,
              instructions: target.body,
            }
          }
        ),
    }),
  }

  // Dynamically mount every future plugin service that declares description/inputSchema
  for (const svc of app.services.list()) {
    if (svc.name.startsWith('ai:')) continue
    if (!svc.description && !svc.inputSchema) continue

    const toolKey = sanitizeServiceToolName(svc.name)
    if (tools[toolKey]) continue

    const schemaObj =
      svc.inputSchema && typeof svc.inputSchema === 'object'
        ? svc.inputSchema
        : { type: 'object', properties: {} }

    tools[toolKey] = tool({
      description: `[插件 ${svc.pluginId}] ${svc.description ?? svc.name}`,
      inputSchema: jsonSchema(schemaObj),
      execute: async (input, { toolCallId }) =>
        runWithLifecycle(
          {
            toolCallId,
            toolName: toolKey,
            displayName: `${svc.pluginId} · ${svc.name}`,
            source: 'service',
            input,
            requiresConfirmation: svc.requiresConfirmation,
            approvalDescription: `调用插件「${svc.pluginId}」服务 ${svc.name}`,
            gateApproval: ctx.gateApproval,
            reportTool: ctx.reportTool,
          },
          async () => app.services.call(svc.name, input)
        ),
    })
  }

  return tools
}
