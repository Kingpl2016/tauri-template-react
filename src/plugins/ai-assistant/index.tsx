import { Sparkles } from 'lucide-react'
import { definePlugin } from '@app/plugin'
import en from './locales/en.json'
import zh from './locales/zh.json'
import { useAiStore } from './store'
import type { AiContextItem } from './types'
import { runSimpleCompletion } from './services/ai-client'
import { AiCopilotView } from './views/AiCopilotView'
import { AiSettingsPane } from './views/AiSettingsPane'

interface AskWithContextArgs {
  prompt: string
  context?: AiContextItem
  newChat?: boolean
}

interface CompleteArgs {
  prompt: string
  system?: string
}

export default definePlugin(app => {
  void useAiStore.getState().hydrate(app)

  app.i18n.addResources({ en, zh })

  function BoundCopilotView() {
    return <AiCopilotView app={app} />
  }

  function BoundSettingsPane() {
    return <AiSettingsPane app={app} />
  }

  const copilotPage = app.ui.page('right-sidebar', {
    id: 'copilot',
    title: 'AI Copilot',
    titleKey: 'title',
    icon: Sparkles,
    order: 10,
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
      if (args.newChat) {
        store.createConversation()
      }
      if (args.context) {
        store.setAttachedContexts([args.context])
      }
      await store.sendMessage(
        args.prompt,
        args.context ? [args.context] : undefined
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
        },
        required: ['prompt'],
      },
      requiresConfirmation: false,
    }
  )

  app.services.provide<CompleteArgs, string>(
    'ai:complete',
    async args => {
      const { config } = useAiStore.getState()
      const provider =
        config.providers.find(
          p => p.id === config.activeProviderId && p.enabled
        ) ?? config.providers[0]
      if (!provider) {
        throw new Error('No enabled AI provider configured')
      }
      return runSimpleCompletion(provider, args.prompt, args.system)
    },
    {
      description: '静默调用当前默认模型完成单次文本补全',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          system: { type: 'string' },
        },
        required: ['prompt'],
      },
      requiresConfirmation: false,
    }
  )
})
