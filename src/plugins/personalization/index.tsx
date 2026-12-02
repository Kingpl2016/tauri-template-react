import { Palette, RotateCcw } from 'lucide-react'
import { definePlugin, usePluginTranslation } from '@app/plugin'
import { WindowSlotTrigger } from '@/shared/components/TitlebarSlotButton'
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

  const studioWindow = app.ui.window({
    id: 'studio',
    title: 'Personalization',
    titleKey: 'title',
    icon: Palette,
    defaultSize: { width: 940, height: 620 },
    minSize: { width: 640, height: 440 },
    placement: 'center',
    view: BoundPersonalizationPanel,
  })

  function BoundTitlebarTrigger() {
    const { t } = usePluginTranslation('personalization')
    return (
      <WindowSlotTrigger
        icon={Palette}
        label={t('title')}
        isOpen={studioWindow.isOpen}
        subscribe={app.ui.layout.subscribe}
        onToggle={studioWindow.toggle}
        testId="personalization-titlebar-trigger"
      />
    )
  }

  app.ui.slot('titlebar-right', BoundTitlebarTrigger, {
    id: 'studio-trigger',
    order: 20,
  })

  app.ui.statusBarMenu({
    id: 'studio-window',
    label: 'Personalization',
    labelKey: 'title',
    icon: Palette,
    shortcut: 'mod+shift+,',
    order: 20,
    checked: () => studioWindow.isOpen(),
    onSelect: () => studioWindow.toggle(),
  })

  app.commands.add(
    'personalization:toggle',
    'Toggle Personalization Window',
    () => {
      studioWindow.toggle()
    },
    {
      shortcut: 'mod+shift+,',
      labelKey: 'commands.toggle.label',
      description: 'Open or close the floating Personalization studio window',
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
      description: '更新个性化主题包、主色、字体、壁纸或圆角设置',
      requiresConfirmation: false,
    }
  )

  return () => {
    clearPersonalizationFromDocument()
  }
})
