import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import i18n from '@/core/i18n/config'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { commands as tauriCommands } from '@/core/tauri/tauri-bindings'
import aiPlugin from '../index'
import { createThinkStreamParser } from '../services/think-parser'
import {
  buildSkillsPromptSection,
  type loadAllSkills,
  parseSkillMarkdown,
  serializeSkillMarkdown,
} from '../services/skills-manager'
import { buildMcpToolKey, collectActiveMcpTools } from '../services/mcp-manager'
import {
  inferModelMetadata,
  makeModelRef,
  migrateAiConfig,
} from '../services/model-catalog'
import { buildAppAndSkillTools } from '../tools/app-tools'
import { Reasoning } from '../components/ai/Reasoning'
import { AiCopilotView } from '../views/AiCopilotView'
import { AiSettingsPane } from '../views/AiSettingsPane'
import {
  getCachedHighlightHtml,
  highlightCodeToHtml,
  normalizeShikiLang,
} from '../services/shiki-highlighter'
import {
  DEFAULT_AI_CONFIG,
  resetAiSessionApprovalsForTest,
  useAiStore,
} from '../store'

const mockCreateMCPClient = vi.fn()

vi.mock('@ai-sdk/mcp', () => ({
  createMCPClient: (...args: unknown[]) => mockCreateMCPClient(...args),
}))

describe('AI Assistant Plugin', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await i18n.changeLanguage('en')
    resetAiSessionApprovalsForTest()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    useUIStore.setState({
      leftSidebarVisible: true,
      rightSidebarVisible: false,
      focusMode: false,
      canvasStyle: 'floating',
      activitySection: 'workspace',
    })
    const ids = Object.keys(usePluginStore.getState().records)
    for (const id of ids) {
      await unregisterPlugin(id)
    }
    const convId = useAiStore.getState().createConversation()
    useAiStore.setState(state => ({
      config: DEFAULT_AI_CONFIG,
      conversations: state.conversations.filter(c => c.id === convId),
      activeConversationId: convId,
      isStreaming: false,
      pendingApprovals: [],
      attachedContexts: [],
      warnings: [],
    }))
  })

  it('splits <think> blocks cleanly across arbitrary stream chunk boundaries', () => {
    const parser = createThinkStreamParser()
    const chunks = ['<thi', 'nk>step 1', '\nstep 2</th', 'ink>Final ', 'answer']
    let reasoning = ''
    let text = ''
    for (const c of chunks) {
      const out = parser.push(c)
      reasoning += out.reasoningDelta
      text += out.textDelta
    }
    const tail = parser.flush()
    reasoning += tail.reasoningDelta
    text += tail.textDelta

    expect(reasoning).toBe('step 1\nstep 2')
    expect(text).toBe('Final answer')
  })

  it('parses SKILL.md frontmatter and merges disk skills over builtins', async () => {
    const raw = serializeSkillMarkdown(
      'Release Notes',
      '生成版本发布日志',
      '# Steps\n1. Read git log'
    )
    const parsed = parseSkillMarkdown(raw, 'fallback')
    expect(parsed.name).toBe('release-notes')
    expect(parsed.description).toBe('生成版本发布日志')
    expect(parsed.body).toContain('# Steps')

    vi.mocked(tauriCommands.listSkills).mockResolvedValueOnce([
      {
        dirName: 'custom-disk-skill',
        rawContent: raw,
        source: 'user',
        dirPath: '/tmp/.app-local/skills/custom-disk-skill',
        pluginId: null,
      },
    ])

    await registerPlugin({
      id: 'ai-assistant',
      name: 'AI Assistant',
      version: '1.0.0',
      ...aiPlugin,
    })
    await waitFor(() => {
      expect(
        useAiStore
          .getState()
          .skills.some(s => s.dirName === 'custom-disk-skill')
      ).toBe(true)
    })

    const promptBlock = buildSkillsPromptSection(useAiStore.getState().skills)
    expect(promptBlock).toContain('`release-notes`')
    expect(promptBlock).toContain('`app-controller`')
  })

  it('discovers future plugin services with JSON Schema and gates execution', async () => {
    const noteCreateSpy = vi.fn().mockResolvedValue({ id: 'n-1' })

    await registerPlugin({
      id: 'future-notes',
      name: 'Notes',
      version: '1.0.0',
      setup(app) {
        app.services.provide('notes:create', noteCreateSpy, {
          description: 'Create a note in Notes plugin',
          inputSchema: {
            type: 'object',
            properties: { title: { type: 'string' } },
            required: ['title'],
          },
          requiresConfirmation: true,
        })
      },
    })

    let capturedTools: ReturnType<typeof buildAppAndSkillTools> | null = null
    const gateApproval = vi.fn().mockResolvedValue(true)
    const reportTool = vi.fn()

    await registerPlugin({
      id: 'ai-tester',
      name: 'AI Tester',
      version: '1.0.0',
      setup(app) {
        capturedTools = buildAppAndSkillTools({
          app,
          skills: [],
          autoApproveSafeUi: true,
          autoApproveCommands: false,
          gateApproval,
          reportTool,
        })
      },
    })

    expect(capturedTools).not.toBeNull()
    const svcTool = (capturedTools as Record<string, unknown> | null)?.[
      'svc__notes_create'
    ] as
      | {
          description?: string
          execute?: (
            input: unknown,
            opts: { toolCallId: string; messages: never[]; context: object }
          ) => Promise<unknown>
        }
      | undefined
    expect(svcTool).toBeDefined()
    expect(svcTool?.description).toContain('Create a note in Notes plugin')

    const result = await svcTool?.execute?.(
      { title: 'Hello' },
      { toolCallId: 'tc-1', messages: [], context: {} }
    )
    expect(gateApproval).toHaveBeenCalledTimes(1)
    expect(noteCreateSpy).toHaveBeenCalledWith({ title: 'Hello' })
    expect(result).toEqual({ id: 'n-1' })

    // Verify denial skips service execution
    gateApproval.mockResolvedValueOnce(false)
    const denied = await svcTool?.execute?.(
      { title: 'Blocked' },
      { toolCallId: 'tc-2', messages: [], context: {} }
    )
    expect(denied).toEqual({
      denied: true,
      reason: 'User denied tool execution',
    })
    expect(noteCreateSpy).toHaveBeenCalledTimes(1)
  })

  it('connects HTTP/SSE MCP servers and namespaces tools safely', async () => {
    const remoteExec = vi.fn().mockResolvedValue({ items: [1, 2] })
    const closeMock = vi.fn().mockResolvedValue(undefined)
    mockCreateMCPClient.mockResolvedValueOnce({
      tools: vi.fn().mockResolvedValue({
        search_docs: {
          description: 'Search documentation',
          inputSchema: {},
          execute: remoteExec,
        },
      }),
      close: closeMock,
    })

    expect(buildMcpToolKey('My GitHub', 'search-docs')).toBe(
      'mcp__my_github__search_docs'
    )

    const collected = await collectActiveMcpTools(
      [
        {
          id: 'm1',
          name: 'My GitHub',
          transport: 'http',
          url: 'https://example.com/mcp',
          headers: {},
          enabled: true,
        },
      ],
      async () => true,
      vi.fn()
    )

    const key = 'mcp__my_github__search_docs'
    expect(collected.tools[key]).toBeDefined()
    const out = await collected.tools[key]?.execute?.(
      { q: 'tauri' },
      { toolCallId: 'mcp-1', messages: [], context: {} }
    )
    expect(remoteExec).toHaveBeenCalledWith(
      { q: 'tauri' },
      { toolCallId: 'mcp-1', messages: [], context: {} }
    )
    expect(out).toEqual({ items: [1, 2] })

    await collected.cleanup()
    expect(closeMock).toHaveBeenCalledTimes(1)
  })

  it('auto-expands Reasoning while thinking and collapses when answer starts (with i18n)', async () => {
    await registerPlugin({
      id: 'ai-assistant',
      name: 'AI Copilot',
      version: '1.0.0',
      ...aiPlugin,
    })

    const { rerender } = render(
      <Reasoning content="Step 1 thinking" isStreaming hasAnswer={false} />
    )
    expect(screen.getByText('Thinking deeply…')).toBeInTheDocument()
    expect(screen.getByText('Step 1 thinking')).toBeInTheDocument()

    rerender(
      <Reasoning
        content="Step 1 thinking"
        isStreaming={false}
        hasAnswer
        durationMs={1500}
      />
    )
    expect(screen.getByText('Thought for 1.5s')).toBeInTheDocument()
    expect(screen.queryByText('Step 1 thinking')).toBeNull()

    await i18n.changeLanguage('zh')
    await waitFor(() => {
      expect(screen.getByText('已思考 1.5s')).toBeInTheDocument()
    })
  })

  it('registers floating windows for Copilot and Settings and supports ai:askWithContext', async () => {
    useUIStore.setState({ floatingWindows: [], floatingWindowRects: {} })
    await registerPlugin({
      id: 'ai-assistant',
      name: 'AI Copilot',
      version: '1.0.0',
      ...aiPlugin,
    })

    const store = usePluginStore.getState()
    expect(store.activityItems).toHaveLength(0)
    expect(store.pages['main-content']).toHaveLength(0)
    expect(store.pages['right-sidebar']).toHaveLength(0)
    expect(store.preferencePanes).toHaveLength(0)
    expect(store.windows.map(w => w.key)).toEqual([
      'ai-assistant:window:settings',
      'ai-assistant:window:copilot',
    ])

    await pluginServiceRegistry.call('ai:askWithContext', {
      prompt: 'Switch to dark mode',
      newChat: true,
    })
    expect(
      useUIStore
        .getState()
        .floatingWindows.some(w => w.key === 'ai-assistant:window:copilot')
    ).toBe(true)

    // Render CopilotView directly via a stub PluginApp from a helper plugin
    let helperApp: Parameters<typeof loadAllSkills>[0] = null
    await registerPlugin({
      id: 'helper',
      name: 'Helper',
      version: '1.0.0',
      setup(app) {
        helperApp = app
      },
    })
    expect(helperApp).not.toBeNull()
    if (!helperApp) return

    const onOpenSettings = vi.fn()
    render(<AiCopilotView app={helperApp} onOpenSettings={onOpenSettings} />)
    const settingsBtn = screen.getByRole('button', { name: 'AI Settings' })
    fireEvent.click(settingsBtn)
    expect(onOpenSettings).toHaveBeenCalledTimes(1)

    const textarea = screen.getByPlaceholderText(/Type a prompt or command/)
    fireEvent.change(textarea, { target: { value: 'Switch to dark mode' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(
      () => {
        expect(screen.getAllByText(/深色主题/).length).toBeGreaterThan(0)
      },
      { timeout: 3000 }
    )
  })

  it('starts with 1 default provider and supports adding, editing, and deleting providers', async () => {
    expect(DEFAULT_AI_CONFIG.providers).toHaveLength(1)

    await registerPlugin({
      id: 'ai-assistant',
      name: 'AI Copilot',
      version: '1.0.0',
      ...aiPlugin,
    })

    let helperApp: Parameters<typeof loadAllSkills>[0] = null
    await registerPlugin({
      id: 'helper-settings',
      name: 'Helper Settings',
      version: '1.0.0',
      setup(app) {
        helperApp = app
      },
    })
    expect(helperApp).not.toBeNull()
    if (!helperApp) return

    render(<AiSettingsPane app={helperApp} />)
    // Only 1 provider initially, so delete button is hidden
    expect(screen.queryByRole('button', { name: 'Delete provider' })).toBeNull()

    // Click "+ Add" and add DeepSeek from preset templates
    fireEvent.click(screen.getByRole('button', { name: /Add/ }))
    fireEvent.click(screen.getByRole('button', { name: /^DeepSeek/ }))

    await waitFor(() => {
      expect(useAiStore.getState().config.providers).toHaveLength(2)
    })

    // Both preset models appear in the multi-model list
    expect(screen.getByText('deepseek-reasoner')).toBeInTheDocument()
    expect(screen.getByText('deepseek-chat')).toBeInTheDocument()

    // Add a custom model under DeepSeek
    const customInput = screen.getByPlaceholderText(/Enter custom model ID/)
    fireEvent.change(customInput, { target: { value: 'deepseek-v3-custom' } })
    fireEvent.click(screen.getByRole('button', { name: /Add Model/ }))
    await waitFor(() => {
      const deepseek = useAiStore
        .getState()
        .config.providers.find(p => p.name === 'DeepSeek')
      expect(deepseek?.models.some(m => m.id === 'deepseek-v3-custom')).toBe(
        true
      )
    })

    // Delete button is now visible and removes the selected provider
    const deleteBtn = screen.getByRole('button', { name: 'Delete provider' })
    fireEvent.click(deleteBtn)
    await waitFor(() => {
      expect(useAiStore.getState().config.providers).toHaveLength(1)
    })
  })

  it('migrates legacy v1 provider config to v2 multi-model roles and supports ai:structured / ai:listModels', async () => {
    const migrated = migrateAiConfig({
      version: 1,
      activeProviderId: 'ds-1',
      providers: [
        {
          id: 'ds-1',
          name: 'DeepSeek',
          protocol: 'openai-compatible',
          baseUrl: 'https://api.deepseek.com/v1',
          apiKey: 'sk-test',
          model: 'deepseek-reasoner',
          recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
          enabled: true,
          supportsReasoning: true,
        },
      ],
    })

    expect(migrated.version).toBe(2)
    expect(migrated.roles.chat).toBe(makeModelRef('ds-1', 'deepseek-reasoner'))
    expect(migrated.providers[0]?.models.map(m => m.id)).toEqual([
      'deepseek-reasoner',
      'deepseek-chat',
    ])

    const meta = inferModelMetadata('claude-sonnet-4-20250514')
    expect(meta.group).toBe('Claude')
    expect(meta.capabilities.reasoning).toBe(true)
    expect(meta.capabilities.vision).toBe(true)
    expect(meta.contextWindow).toBe(200_000)

    await registerPlugin({
      id: 'ai-assistant',
      name: 'AI Copilot',
      version: '1.0.0',
      ...aiPlugin,
    })

    const listed = (await pluginServiceRegistry.call('ai:listModels')) as {
      models: { modelId: string }[]
    }
    expect(listed.models.some(m => m.modelId === 'mock-copilot-v1')).toBe(true)

    const structured = (await pluginServiceRegistry.call('ai:structured', {
      prompt: 'Extract CAD dimensions',
      schema: {
        type: 'object',
        properties: { width: { type: 'number' }, height: { type: 'number' } },
      },
      role: 'fast',
    })) as { mock: boolean; schemaKeys: string[] }
    expect(structured.mock).toBe(true)
    expect(structured.schemaKeys).toEqual(['width', 'height'])
  })

  it('normalizes shiki language aliases and caches highlighted HTML', async () => {
    expect(normalizeShikiLang('  TS ')).toBe('typescript')
    expect(normalizeShikiLang('py')).toBe('python')
    expect(normalizeShikiLang('')).toBe('text')

    expect(await highlightCodeToHtml('plain text', 'text')).toBeNull()
    expect(await highlightCodeToHtml('a'.repeat(20001), 'ts')).toBeNull()

    const snippet = 'const count: number = 42'
    const html = await highlightCodeToHtml(snippet, 'ts')
    expect(html).toContain('shiki')
    expect(html).toContain('count')
    expect(getCachedHighlightHtml(snippet, 'typescript')).toBe(html)
  })
})
