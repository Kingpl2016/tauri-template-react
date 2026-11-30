import { Palette, RotateCcw } from 'lucide-react'
import { definePlugin } from '@app/plugin'
import en from './locales/en.json'
import zh from './locales/zh.json'
import { clearPersonalizationFromDocument } from './apply-theme'
import { usePersonalizationStore } from './store'
import type { PersonalizationConfig } from './types'
import { LazyPersonalizationPanel } from './views/lazy-views'

export default definePlugin(app => {
  usePersonalizationStore.getState().bindApp(app)
  void usePersonalizationStore.getState().hydrate(app)

  app.i18n.addResources({ en, zh })

  function BoundPersonalizationPanel() {
    return <LazyPersonalizationPanel app={app} />
  }

  // Register strictly as a right-sidebar panel (opened via top-right dropdown multi-select)
  const panelHandle = app.ui.page('right-sidebar', {
    id: 'studio',
    title: 'Personalization',
    titleKey: 'title',
    icon: Palette,
    order: 20,
    keepAlive: true,
    allowMultiple: false,
    view: BoundPersonalizationPanel,
  })

  app.commands.add(
    'personalization:toggle',
    'Toggle Personalization Panel',
    () => {
      app.ui.layout.toggleRightPane(panelHandle.key)
    },
    {
      labelKey: 'commands.toggle.label',
      description: 'Open or close the right-side Personalization panel',
      descriptionKey: 'commands.toggle.description',
      group: 'Personalization',
      groupKey: 'group',
      icon: Palette,
    }
  )

  app.commands.add(
    'personalization:reset',
    'Reset Personalization',
    () => {
      usePersonalizationStore.getState().resetConfig()
      app.toast(app.i18n.t('resetToast'), 'info')
    },
    {
      labelKey: 'commands.reset.label',
      description: 'Restore theme pack, fonts, and geometry to defaults',
      descriptionKey: 'commands.reset.description',
      group: 'Personalization',
      groupKey: 'group',
      icon: RotateCcw,
    }
  )

  app.services.provide<undefined, PersonalizationConfig>(
    'personalization:getConfig',
    () => usePersonalizationStore.getState().config,
    {
      description: '读取当前个性化主题与排版配置',
      requiresConfirmation: false,
    }
  )

  app.services.provide<Partial<PersonalizationConfig>, PersonalizationConfig>(
    'personalization:update',
    patch => {
      usePersonalizationStore.getState().updateConfig(patch)
      return usePersonalizationStore.getState().config
    },
    {
      description: '更新个性化主题包、主色、字体或圆角设置',
      requiresConfirmation: false,
    }
  )

  return () => {
    clearPersonalizationFromDocument()
  }
})
