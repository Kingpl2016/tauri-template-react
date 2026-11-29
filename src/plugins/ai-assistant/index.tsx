import { Sparkles } from 'lucide-react'
import { definePlugin } from '@app/plugin'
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

  app.i18n.add('zh', {
    'aiAssistant.title': 'AI 助手',
    'aiAssistant.settings': 'AI 助手',
  })
  app.i18n.add('en', {
    'aiAssistant.title': 'AI Copilot',
    'aiAssistant.settings': 'AI Copilot',
  })

  function BoundCopilotView() {
    return <AiCopilotView app={app} />
  }

  function BoundSettingsPane() {
    return <AiSettingsPane app={app} />
  }

  const copilotPage = app.ui.page('right-sidebar', {
    id: 'copilot',
    title: 'AI 助手',
    icon: Sparkles,
    order: 10,
    view: BoundCopilotView,
  })

  app.ui.settings('AI 助手', BoundSettingsPane, {
    id: 'ai-settings',
    icon: Sparkles,
    order: 50,
  })

  app.commands.add(
    'ai:toggle-copilot',
    '切换右侧 AI 副驾',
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
      description: '展开或收起右侧栏 AI 副驾助手',
      group: 'AI 助手',
      icon: Sparkles,
    }
  )

  app.commands.add(
    'ai:new-chat',
    '新建 AI 对话',
    () => {
      copilotPage.activate()
      useAiStore.getState().createConversation()
    },
    {
      description: '打开 AI 副驾并创建新会话',
      group: 'AI 助手',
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
