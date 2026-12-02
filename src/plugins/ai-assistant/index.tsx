import { Settings2, Sparkles } from 'lucide-react'
import { definePlugin, usePluginTranslation, type PluginApp } from '@app/plugin'
import { WindowSlotTrigger } from '@/shared/components/TitlebarSlotButton'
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

async function resolveServiceTarget(
  app: PluginApp,
  args: { role?: AiModelRole; modelRef?: AiModelRef }
) {
  await useAiStore.getState().hydrate(app)
  const { config } = useAiStore.getState()
  const target = resolveModelTarget(
    config,
    args.modelRef ?? args.role ?? 'serviceDefault'
  )
  if (!target) {
    throw new Error('No enabled AI model configured')
  }
  return target
}

export default definePlugin(app => {
  useAiStore.getState().bindApp(app)
  void useAiStore.getState().hydrate(app)

  app.i18n.addResources({ en, zh })

  function BoundSettingsPane() {
    return <LazyAiSettingsPane app={app} />
  }

  const settingsWindow = app.ui.window({
    id: 'settings',
    title: 'AI Settings',
    titleKey: 'settingsTitle',
    icon: Settings2,
    defaultSize: { width: 880, height: 620 },
    minSize: { width: 620, height: 420 },
    placement: 'center',
    view: BoundSettingsPane,
  })

  function BoundCopilotView() {
    return (
      <LazyAiCopilotView
        app={app}
        onOpenSettings={() => settingsWindow.open()}
      />
    )
  }

  const copilotWindow = app.ui.window({
    id: 'copilot',
    title: 'AI Copilot',
    titleKey: 'title',
    icon: Sparkles,
    defaultSize: { width: 440, height: 680 },
    minSize: { width: 340, height: 400 },
    placement: 'right',
    view: BoundCopilotView,
  })

  function BoundCopilotTrigger() {
    const { t } = usePluginTranslation('ai-assistant')
    return (
      <WindowSlotTrigger
        icon={Sparkles}
        label={t('title')}
        isOpen={copilotWindow.isOpen}
        subscribe={app.ui.layout.subscribe}
        onToggle={copilotWindow.toggle}
        testId="ai-copilot-titlebar-trigger"
      />
    )
  }

  app.ui.slot('titlebar-right', BoundCopilotTrigger, {
    id: 'copilot-trigger',
    order: 15,
  })

  app.ui.statusBarMenu({
    id: 'copilot-window',
    label: 'AI Copilot',
    labelKey: 'title',
    icon: Sparkles,
    shortcut: 'mod+shift+a',
    order: 10,
    checked: () => copilotWindow.isOpen(),
    onSelect: () => copilotWindow.toggle(),
  })

  app.commands.add(
    'ai:toggle-copilot',
    'Toggle AI Copilot',
    () => {
      copilotWindow.toggle()
    },
    {
      shortcut: 'mod+shift+a',
      labelKey: 'commands.toggleCopilot.label',
      description: 'Open or close the floating AI Copilot window',
      descriptionKey: 'commands.toggleCopilot.description',
      group: 'AI Copilot',
      groupKey: 'group',
      icon: Sparkles,
    }
  )

  app.commands.add(
    'ai:open-settings',
    'Open AI Settings',
    () => {
      settingsWindow.open()
    },
    {
      labelKey: 'commands.openSettings.label',
      description: 'Open the floating AI Settings window',
      descriptionKey: 'commands.openSettings.description',
      group: 'AI Copilot',
      groupKey: 'group',
      icon: Settings2,
    }
  )

  app.commands.add(
    'ai:new-chat',
    'New AI Chat',
    () => {
      copilotWindow.open()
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
      copilotWindow.open()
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
      const target = await resolveServiceTarget(app, args)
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
      const target = await resolveServiceTarget(app, args)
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
