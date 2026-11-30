import { createMCPClient } from '@ai-sdk/mcp'
import type { Tool } from 'ai'
import type { AiMcpServerConfig, AiToolCallRecord } from '../types'

export interface McpToolSummary {
  name: string
  description?: string
}

export interface McpConnectionTestResult {
  ok: boolean
  serverName?: string
  tools: McpToolSummary[]
  error?: string
}

export type ApprovalGateFn = (params: {
  toolCallId: string
  toolName: string
  description: string
  input: unknown
  source: AiToolCallRecord['source']
  requiresConfirmation: boolean
}) => Promise<boolean>

export type ToolLifecycleReporter = (record: AiToolCallRecord) => void

function sanitizeSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export function buildMcpToolKey(serverName: string, toolName: string): string {
  const ns = sanitizeSegment(serverName) || 'server'
  const fn = sanitizeSegment(toolName) || 'tool'
  return `mcp__${ns}__${fn}`
}

export function formatNetworkOrCorsError(error: unknown, url?: string): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/failed to fetch|networkerror|cors|load failed/i.test(message)) {
    const target = url ? ` (${url})` : ''
    return `网络请求或跨域 (CORS) 被拦截${target}：${message}。提示：纯前端模式下，远程服务端需允许当前源跨域访问；本地服务可通过 supergateway / mcp-proxy 暴露 HTTP/SSE 端点。`
  }
  return message
}

export async function testMcpConnection(
  server: AiMcpServerConfig
): Promise<McpConnectionTestResult> {
  if (!server.url.trim()) {
    return { ok: false, tools: [], error: '请填写 MCP Server URL' }
  }

  let client: Awaited<ReturnType<typeof createMCPClient>> | null = null
  try {
    client = await createMCPClient({
      transport: {
        type: server.transport,
        url: server.url.trim(),
        headers:
          Object.keys(server.headers).length > 0 ? server.headers : undefined,
      },
    })

    const listed = await client.listTools()
    const tools: McpToolSummary[] = listed.tools.map(t => ({
      name: t.name,
      description: t.description,
    }))

    return {
      ok: true,
      serverName: client.serverInfo?.name ?? server.name,
      tools,
    }
  } catch (error) {
    return {
      ok: false,
      tools: [],
      error: formatNetworkOrCorsError(error, server.url),
    }
  } finally {
    if (client) {
      await client.close().catch(() => undefined)
    }
  }
}

export interface CollectedMcpTools {
  tools: Record<string, Tool>
  warnings: string[]
  cleanup: () => Promise<void>
}

/**
 * Connects all enabled HTTP/SSE MCP servers concurrently, wraps each remote tool
 * with the approval gate + UI lifecycle reporter, and returns a cleanup disposer.
 */
export async function collectActiveMcpTools(
  servers: readonly AiMcpServerConfig[],
  gateApproval: ApprovalGateFn,
  reportTool: ToolLifecycleReporter
): Promise<CollectedMcpTools> {
  const enabled = servers.filter(s => s.enabled && s.url.trim())
  if (enabled.length === 0) {
    return {
      tools: {},
      warnings: [],
      cleanup: async () => undefined,
    }
  }

  const clients: Awaited<ReturnType<typeof createMCPClient>>[] = []
  const tools: Record<string, Tool> = {}
  const warnings: string[] = []

  const results = await Promise.allSettled(
    enabled.map(async server => {
      const client = await createMCPClient({
        transport: {
          type: server.transport,
          url: server.url.trim(),
          headers:
            Object.keys(server.headers).length > 0 ? server.headers : undefined,
        },
      })
      try {
        const mcpTools = await client.tools()
        return { server, client, mcpTools }
      } catch (error) {
        await client.close().catch(() => undefined)
        throw error
      }
    })
  )

  for (let i = 0; i < results.length; i += 1) {
    const res = results[i]
    const server = enabled[i]
    if (!res || !server) continue

    if (res.status === 'rejected') {
      warnings.push(
        `MCP "${server.name}" 连接失败：${formatNetworkOrCorsError(res.reason, server.url)}`
      )
      continue
    }

    clients.push(res.value.client)
    for (const [origName, rawTool] of Object.entries(res.value.mcpTools)) {
      const namespacedKey = buildMcpToolKey(server.name, origName)
      const wrappedTool = {
        ...rawTool,
        description: `[MCP:${server.name}] ${rawTool.description ?? origName}`,
        execute: async (
          input: unknown,
          execOptions?: Parameters<typeof rawTool.execute>[1]
        ) => {
          const callId =
            execOptions?.toolCallId ??
            `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
          const approved = await gateApproval({
            toolCallId: callId,
            toolName: namespacedKey,
            description: `调用 MCP 服务「${server.name}」的工具 ${origName}`,
            input,
            source: 'mcp',
            requiresConfirmation: true,
          })

          if (!approved) {
            reportTool({
              id: callId,
              toolName: namespacedKey,
              displayName: `${server.name} · ${origName}`,
              input,
              status: 'denied',
              error: '用户拒绝执行该 MCP 工具',
              source: 'mcp',
            })
            return { denied: true, reason: 'User denied MCP tool execution' }
          }

          reportTool({
            id: callId,
            toolName: namespacedKey,
            displayName: `${server.name} · ${origName}`,
            input,
            status: 'running',
            source: 'mcp',
          })

          try {
            const output = await rawTool.execute(input, execOptions)
            reportTool({
              id: callId,
              toolName: namespacedKey,
              displayName: `${server.name} · ${origName}`,
              input,
              output,
              status: 'completed',
              source: 'mcp',
            })
            return output
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error)
            reportTool({
              id: callId,
              toolName: namespacedKey,
              displayName: `${server.name} · ${origName}`,
              input,
              error: msg,
              status: 'error',
              source: 'mcp',
            })
            throw error
          }
        },
      } as Tool
      tools[namespacedKey] = wrappedTool
    }
  }

  return {
    tools,
    warnings,
    cleanup: async () => {
      await Promise.allSettled(clients.map(c => c.close()))
    },
  }
}
