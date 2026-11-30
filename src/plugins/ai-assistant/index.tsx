import { Sparkles } from 'lucide-react'
import { definePlugin, type PluginPageViewProps } from '@app/plugin'
import en from './locales/en.json'
import zh from './locales/zh.json'
import { listEnabledModels, resolveModelTarget } from './services/model-catalog'
import { useAiStore } from './store'
import type { AiContextItem, AiModelRef, AiModelRole } from './types'
import { LazyAiCopilotView, LazyAiSettingsPane } from './views/lazy-views'

interface AskWithContextArgs {
  prompt: string
  context?: AiContextItem
  newChat?: boolean
  modelRef?: AiModelRef
}

interface CompleteArgs {
  prompt: string
  system?: string
  role?: AiModelRole
  modelRef?: AiModelRef
}

interface StructuredArgs {
  prompt: string
  schema: Record<string, unknown>
  system?: string
  role?: AiModelRole
  modelRef?: AiModelRef
}

export default definePlugin(app => {
  useAiStore.getState().bindApp(app)
  void useAiStore.getState().hydrate(app)

  app.i18n.addResources({ en, zh })

  function BoundCopilotView(props: PluginPageViewProps) {
    return <LazyAiCopilotView app={app} instanceId={props.instanceId} />
  }

  function BoundSettingsPane() {
    return <LazyAiSettingsPane app={app} />
  }

  const copilotPage = app.ui.page('right-sidebar', {
    id: 'copilot',
    title: 'AI Copilot',
    titleKey: 'title',
    icon: Sparkles,
    order: 10,
    keepAlive: true,
    allowMultiple: true,
    view: BoundCopilotView,
  })

  app.ui.settings('AI Copilot', BoundSettingsPane, {
    id: 'ai-settings',
    labelKey: 'settingsTitle',
    icon: Sparkles,
    order: 50,
  })

  app.commands.add(
    'ai:toggle-copilot',
    'Toggle AI Copilot',
    () => {
      const state = app.ui.layout.getState()
      const isCopilotActive = state.rightSidebarVisible
      if (isCopilotActive) {
        const activeRight = app.ui.layout
          .listPages('right-sidebar')
          .find(p => p.active)
        if (activeRight?.key === copilotPage.key) {
          app.ui.layout.closeRightSidebar()
          return
        }
      }
      copilotPage.activate()
    },
    {
      shortcut: 'mod+shift+a',
      labelKey: 'commands.toggleCopilot.label',
      description: 'Expand or collapse the right-sidebar AI Copilot',
      descriptionKey: 'commands.toggleCopilot.description',
      group: 'AI Copilot',
      groupKey: 'group',
      icon: Sparkles,
    }
  )

  app.commands.add(
    'ai:new-chat',
    'New AI Chat',
    () => {
      copilotPage.activate()
      useAiStore.getState().createConversation()
    },
    {
      labelKey: 'commands.newChat.label',
      description: 'Open AI Copilot and start a new conversation',
      descriptionKey: 'commands.newChat.description',
      group: 'AI Copilot',
      groupKey: 'group',
      icon: Sparkles,
    }
  )

  app.services.provide<AskWithContextArgs, { conversationId: string }>(
    'ai:askWithContext',
    async args => {
      copilotPage.activate()
      const store = useAiStore.getState()
      await store.hydrate(app)
      if (args.newChat) {
        store.createConversation()
      }
      if (args.context) {
        store.setAttachedContexts([args.context])
      }
      await store.sendMessage(
        args.prompt,
        args.context ? [args.context] : undefined,
        { modelRef: args.modelRef }
      )
      return { conversationId: useAiStore.getState().activeConversationId }
    },
    {
      description: '展开右侧 AI 副驾并附带上下文发起提问',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          newChat: { type: 'boolean' },
          modelRef: { type: 'string' },
        },
        required: ['prompt'],
      },
      requiresConfirmation: false,
    }
  )

  app.services.provide<CompleteArgs, string>(
    'ai:complete',
    async args => {
      await useAiStore.getState().hydrate(app)
      const { config } = useAiStore.getState()
      const target = resolveModelTarget(
        config,
        args.modelRef ?? args.role ?? 'serviceDefault'
      )
      if (!target) {
        throw new Error('No enabled AI model configured')
      }
      const { runSimpleCompletion } = await import('./services/ai-client')
      return runSimpleCompletion(
        target.provider,
        target.model.id,
        args.prompt,
        args.system
      )
    },
    {
      description: '静默调用指定角色或模型完成单次文本补全',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          system: { type: 'string' },
          role: {
            type: 'string',
            enum: ['chat', 'fast', 'reasoning', 'serviceDefault'],
          },
          modelRef: { type: 'string' },
        },
        required: ['prompt'],
      },
      requiresConfirmation: false,
    }
  )

  app.services.provide<StructuredArgs, unknown>(
    'ai:structured',
    async args => {
      await useAiStore.getState().hydrate(app)
      const { config } = useAiStore.getState()
      const target = resolveModelTarget(
        config,
        args.modelRef ?? args.role ?? 'serviceDefault'
      )
      if (!target) {
        throw new Error('No enabled AI model configured')
      }
      const { runStructuredCompletion } = await import('./services/ai-client')
      return runStructuredCompletion(
        target.provider,
        target.model.id,
        args.prompt,
        args.schema,
        args.system
      )
    },
    {
      description: '无头结构化 JSON 补全（供任意行业插件调用，不依赖聊天界面）',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          schema: { type: 'object' },
          system: { type: 'string' },
          role: {
            type: 'string',
            enum: ['chat', 'fast', 'reasoning', 'serviceDefault'],
          },
          modelRef: { type: 'string' },
        },
        required: ['prompt', 'schema'],
      },
      requiresConfirmation: false,
    }
  )

  app.services.provide<
    undefined,
    {
      roles: ReturnType<typeof useAiStore.getState>['config']['roles']
      models: {
        ref: AiModelRef
        providerId: string
        providerName: string
        modelId: string
        capabilities: Record<string, boolean | undefined>
      }[]
    }
  >(
    'ai:listModels',
    async () => {
      await useAiStore.getState().hydrate(app)
      const { config } = useAiStore.getState()
      return {
        roles: config.roles,
        models: listEnabledModels(config).map(item => ({
          ref: item.ref,
          providerId: item.provider.id,
          providerName: item.provider.name,
          modelId: item.model.id,
          capabilities: { ...item.model.capabilities },
        })),
      }
    },
    {
      description: '列出所有已启用的 AI 模型及其能力标签与角色路由',
      requiresConfirmation: false,
    }
  )
})
