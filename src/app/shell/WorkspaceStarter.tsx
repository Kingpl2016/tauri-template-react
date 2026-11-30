import { Globe, Moon, Sparkles, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/core/hooks/use-theme'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  StarterExtensionsBento,
  StarterQuickActions,
} from './starter/StarterSections'

export function WorkspaceStarter() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const records = usePluginStore(state => state.records)
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const mainPages = usePluginStore(state => state.pages['main-content'])
  const appPaths = usePluginStore(state => state.appPaths)
  const canvasStyle = useUIStore(state => state.canvasStyle)

  const pluginList = Object.values(records)
  const hasAiCopilot = rightPages.some(p => p.pluginId === 'ai-assistant')

  const handleToggleLanguage = () => {
    const nextLng = i18n.language.startsWith('zh') ? 'en' : 'zh'
    void i18n.changeLanguage(nextLng)
  }

  const handleToggleTheme = () => {
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        document.documentElement.classList.contains('dark'))
    setTheme(isDark ? 'light' : 'dark')
  }

  const handleOpenPlugin = (pluginId: string) => {
    const mainTarget = mainPages.find(p => p.pluginId === pluginId)
    if (mainTarget) {
      usePluginStore.getState().setActivePageKey('main-content', mainTarget.key)
      return
    }
    const rightTarget = rightPages.find(p => p.pluginId === pluginId)
    if (rightTarget) {
      usePluginStore
        .getState()
        .setActivePageKey('right-sidebar', rightTarget.key)
      useUIStore.getState().setRightSidebarVisible(true)
      return
    }
    useUIStore.getState().openPreferences('plugins')
  }

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto px-6 py-7 select-none">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft text-brand shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  {t('starter.title')}
                </h1>
                <Badge variant="outline" className="h-5 font-mono text-[10px]">
                  v{__APP_VERSION__}
                </Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {t('starter.pluginCount', { count: pluginList.length })}
                </span>
                <span className="hidden rounded-full border border-border/70 bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground sm:inline-flex">
                  {canvasStyle === 'floating'
                    ? t('preferences.appearance.canvasStyle.floating')
                    : t('preferences.appearance.canvasStyle.flush')}
                </span>
              </div>
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                {t('starter.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 text-xs"
              onClick={handleToggleLanguage}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{i18n.language.startsWith('zh') ? '中文' : 'EN'}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 text-xs"
              onClick={handleToggleTheme}
            >
              <Sun className="hidden h-3.5 w-3.5 dark:block" />
              <Moon className="block h-3.5 w-3.5 dark:hidden" />
              <span>
                {theme === 'dark'
                  ? t('preferences.appearance.theme.dark')
                  : t('preferences.appearance.theme.light')}
              </span>
            </Button>
          </div>
        </div>

        <StarterQuickActions
          hasAiCopilot={hasAiCopilot}
          pluginCount={pluginList.length}
          onOpenPlugin={handleOpenPlugin}
        />

        <StarterExtensionsBento
          pluginList={pluginList}
          mainPages={mainPages}
          rightPages={rightPages}
          appPaths={appPaths}
          onOpenPlugin={handleOpenPlugin}
        />

        <p className="text-center text-[11px] text-muted-foreground/80">
          {t('starter.resizeHint')}
        </p>
      </div>
    </div>
  )
}
