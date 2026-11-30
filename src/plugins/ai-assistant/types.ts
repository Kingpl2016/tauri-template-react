export type AiProviderProtocol =
  'mock' | 'openai-compatible' | 'anthropic' | 'google' | 'ollama'

export interface AiModelCapabilities {
  reasoning?: boolean
  vision?: boolean
  tools?: boolean
  webSearch?: boolean
}

export interface AiModelEntry {
  id: string
  displayName?: string
  group?: string
  enabled: boolean
  capabilities: AiModelCapabilities
  contextWindow?: number
  source: 'preset' | 'fetched' | 'custom'
}

/** Canonical model reference: `${providerId}::${modelId}` */
export type AiModelRef = `${string}::${string}`

export type AiModelRole = 'chat' | 'fast' | 'reasoning' | 'serviceDefault'

export interface AiModelRoles {
  chat: AiModelRef
  fast?: AiModelRef
  reasoning?: AiModelRef
  serviceDefault?: AiModelRef
}

export interface AiProviderConfig {
  id: string
  name: string
  subtitle?: string
  protocol: AiProviderProtocol
  baseUrl: string
  apiKey: string
  headers?: Record<string, string>
  enabled: boolean
  models: AiModelEntry[]
}

export interface AiMcpServerConfig {
  id: string
  name: string
  transport: 'http' | 'sse'
  url: string
  headers: Record<string, string>
  enabled: boolean
}

export interface AiConfigFile {
  version: 2
  roles: AiModelRoles
  favoriteModels: AiModelRef[]
  systemPrompt: string
  temperature: number
  enableThinking: boolean
  autoApproveSafeUi: boolean
  autoApproveCommands: boolean
  autoTitleWithFastModel: boolean
  providers: AiProviderConfig[]
  mcpServers: AiMcpServerConfig[]
  disabledSkills: string[]
}

/** Legacy v1 provider shape kept strictly for automatic lossless migration */
export interface LegacyAiProviderConfig {
  id: string
  name: string
  subtitle?: string
  protocol: AiProviderProtocol
  baseUrl: string
  apiKey: string
  model?: string
  recommendedModels?: string[]
  enabled?: boolean
  supportsReasoning?: boolean
  headers?: Record<string, string>
  models?: AiModelEntry[]
}

export interface AiContextItem {
  id: string
  pluginId: string
  title: string
  summary?: string
  content: string
}

export type ToolCallStatus =
  'pending-approval' | 'running' | 'completed' | 'denied' | 'error'

export interface AiToolCallRecord {
  id: string
  toolName: string
  displayName?: string
  input: unknown
  output?: unknown
  error?: string
  status: ToolCallStatus
  source: 'app' | 'skill' | 'service' | 'mcp'
}

export interface AiTokenUsage {
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  reasoningDurationMs?: number
  toolCalls?: AiToolCallRecord[]
  contextChips?: AiContextItem[]
  status: 'streaming' | 'done' | 'error' | 'aborted'
  error?: string
  createdAt: number
  usage?: AiTokenUsage
}

export interface AiConversation {
  id: string
  title: string
  modelRef?: AiModelRef
  providerId?: string
  model?: string
  createdAt: number
  updatedAt: number
  messages: AiMessage[]
}

export interface ParsedSkill {
  dirName: string
  name: string
  description: string
  body: string
  rawContent: string
  source: 'builtin' | 'user' | 'plugin'
  pluginId?: string | null
  dirPath?: string
  enabled: boolean
}

export type ApprovalDecision = 'allow' | 'allow-session' | 'deny'

export interface PendingApprovalRequest {
  toolCallId: string
  toolName: string
  description: string
  input: unknown
  source: AiToolCallRecord['source']
}

export interface ResolvedModelTarget {
  provider: AiProviderConfig
  model: AiModelEntry
  ref: AiModelRef
}
