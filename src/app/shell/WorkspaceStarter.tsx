import {
  ArrowUpRight,
  Command,
  FolderOpen,
  Globe,
  Maximize2,
  Moon,
  Palette,
  Puzzle,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { resolveManifestText } from '@/core/i18n'
import { useTheme } from '@/core/hooks/use-theme'
import { useUIStore } from '@/core/store/ui-store'
import { usePluginStore } from '@/core/plugin-runtime'
import { commands } from '@/core/tauri/tauri-bindings'
import { cn } from '@/shared/lib/utils'

export function WorkspaceStarter() {
  const { t, i18n } = useTranslation()
  const platform = usePlatform()
  const { theme, setTheme } = useTheme()
  const records = usePluginStore(state => state.records)
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const mainPages = usePluginStore(state => state.pages['main-content'])
  const appPaths = usePluginStore(state => state.appPaths)
  const canvasStyle = useUIStore(state => state.canvasStyle)

  const pluginList = Object.values(records)
  const hasAiCopilot = rightPages.some(p => p.pluginId === 'ai-assistant')

  const commandShortcut = formatShortcut(platform, 'K')
  const focusShortcut = formatShortcut(platform, '\\')
  const prefsShortcut = formatShortcut(platform, ',')
  const copilotShortcut = formatShortcut(platform, 'Shift+A')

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
        {/* Top Workbench Header Strip */}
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

        {/* Quick Actions Row */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('starter.quickActionsTitle')}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => useUIStore.getState().setCommandPaletteOpen(true)}
              className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-start transition-all hover:border-brand/40 hover:bg-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <Command className="h-3.5 w-3.5" />
                </span>
                <Kbd>{commandShortcut}</Kbd>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  {t('starter.cards.commands.title')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('starter.cards.commands.description')}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                useUIStore.getState().openPreferences('appearance')
              }
              className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-start transition-all hover:border-brand/40 hover:bg-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </span>
                <Kbd>{prefsShortcut}</Kbd>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  {t('starter.cards.preferences.title')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('starter.cards.preferences.description')}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => useUIStore.getState().toggleFocusMode()}
              className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-start transition-all hover:border-brand/40 hover:bg-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
                <Kbd>{focusShortcut}</Kbd>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  {t('starter.cards.focus.title')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('starter.cards.focus.description')}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                if (hasAiCopilot) {
                  handleOpenPlugin('ai-assistant')
                } else {
                  useUIStore.getState().openPreferences('plugins')
                }
              }}
              className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-start transition-all hover:border-brand/40 hover:bg-accent/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  {hasAiCopilot ? (
                    <Sparkles className="h-3.5 w-3.5" />
                  ) : (
                    <Puzzle className="h-3.5 w-3.5" />
                  )}
                </span>
                <Kbd>{hasAiCopilot ? copilotShortcut : pluginList.length}</Kbd>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  {hasAiCopilot
                    ? t('starter.cards.copilot.title')
                    : t('preferences.plugins')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {hasAiCopilot
                    ? t('starter.cards.copilot.description')
                    : t('preferences.plugins.installed')}
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Bottom Bento Grid: Extensions Launchpad + Environment & Shortcuts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Extensions Launchpad */}
          <section className="space-y-2.5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t('starter.extensionsTitle')}
              </span>
              <button
                type="button"
                onClick={() => useUIStore.getState().openPreferences('plugins')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline"
              >
                {t('starter.configureExtension')}
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>

            <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-card/75">
              {pluginList.length === 0 ? (
                <div className="p-5 text-center text-xs text-muted-foreground">
                  {t('starter.extensionsEmpty')}
                </div>
              ) : (
                pluginList.map(record => {
                  const displayName = resolveManifestText(
                    record.manifest.nameI18n,
                    record.manifest.name,
                    i18n.language
                  )
                  const displayDesc = record.manifest.description
                    ? resolveManifestText(
                        record.manifest.descriptionI18n,
                        record.manifest.description,
                        i18n.language
                      )
                    : undefined
                  const hasView =
                    mainPages.some(p => p.pluginId === record.manifest.id) ||
                    rightPages.some(p => p.pluginId === record.manifest.id)

                  return (
                    <div
                      key={record.manifest.id}
                      className="flex items-center justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'h-2 w-2 shrink-0 rounded-full',
                              record.status === 'active'
                                ? 'bg-emerald-500'
                                : record.status === 'error'
                                  ? 'bg-destructive'
                                  : 'bg-muted-foreground/40'
                            )}
                          />
                          <span className="truncate text-xs font-semibold text-foreground">
                            {displayName}
                          </span>
                          <Badge
                            variant="outline"
                            className="h-4 text-[10px] font-mono"
                          >
                            v{record.manifest.version}
                          </Badge>
                        </div>
                        {displayDesc && (
                          <p className="line-clamp-1 pl-4 text-[11px] text-muted-foreground">
                            {displayDesc}
                          </p>
                        )}
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant={hasView ? 'secondary' : 'outline'}
                        className="h-7 shrink-0 text-[11px]"
                        onClick={() => handleOpenPlugin(record.manifest.id)}
                      >
                        {hasView
                          ? t('starter.openExtension')
                          : t('starter.configureExtension')}
                      </Button>
                    </div>
                  )
                })
              )}
            </div>
          </section>

          {/* Environment & Quick Keybindings */}
          <section className="space-y-2.5 lg:col-span-5">
            <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t('starter.runtimeTitle')}
            </div>

            <div className="space-y-3 rounded-xl border border-border/70 bg-card/75 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <Palette className="h-3.5 w-3.5 text-brand" />
                  {t('preferences.plugins.modeLabel')}
                </span>
                <Badge variant="secondary" className="text-[10px]">
                  {appPaths?.is_portable
                    ? t('preferences.plugins.portableMode')
                    : t('preferences.plugins.systemMode')}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-[11px]"
                  onClick={() => void commands.openPluginsDir()}
                >
                  <FolderOpen className="h-3 w-3" />
                  plugins/
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-[11px]"
                  onClick={() => void commands.openConfigDir()}
                >
                  <FolderOpen className="h-3 w-3" />
                  config/
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-[11px]"
                  onClick={() => void commands.openSkillsDir()}
                >
                  <FolderOpen className="h-3 w-3" />
                  skills/
                </Button>
              </div>
            </div>
          </section>
        </div>

        <p className="text-center text-[11px] text-muted-foreground/80">
          {t('starter.resizeHint')}
        </p>
      </div>
    </div>
  )
}
