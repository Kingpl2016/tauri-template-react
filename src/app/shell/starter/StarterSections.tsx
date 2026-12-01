import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  Command,
  FolderOpen,
  Maximize2,
  Palette,
  Puzzle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PageContribution, WindowContribution } from '@/core/plugin-api'
import { resolveManifestText } from '@/core/i18n'
import type { PluginRecord } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import type { AppPathsInfo } from '@/core/tauri/tauri-bindings'
import { commands } from '@/core/tauri/tauri-bindings'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { cn } from '@/shared/lib/utils'

interface QuickActionCardItem {
  id: string
  icon: ReactNode
  iconBgClass: string
  badge: string | number
  title: string
  description: string
  onClick: () => void
}

export function StarterQuickActions({
  hasAiCopilot,
  pluginCount,
  onOpenPlugin,
}: {
  hasAiCopilot: boolean
  pluginCount: number
  onOpenPlugin: (pluginId: string) => void
}) {
  const { t } = useTranslation()
  const platform = usePlatform()

  const cards: QuickActionCardItem[] = [
    {
      id: 'commands',
      icon: <Command className="h-3.5 w-3.5" />,
      iconBgClass: 'bg-brand-soft text-brand',
      badge: formatShortcut(platform, 'K'),
      title: t('starter.cards.commands.title'),
      description: t('starter.cards.commands.description'),
      onClick: () => useUIStore.getState().setCommandPaletteOpen(true),
    },
    {
      id: 'preferences',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
      iconBgClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
      badge: formatShortcut(platform, ','),
      title: t('starter.cards.preferences.title'),
      description: t('starter.cards.preferences.description'),
      onClick: () => useUIStore.getState().openPreferences('appearance'),
    },
    {
      id: 'focus',
      icon: <Maximize2 className="h-3.5 w-3.5" />,
      iconBgClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      badge: formatShortcut(platform, '\\'),
      title: t('starter.cards.focus.title'),
      description: t('starter.cards.focus.description'),
      onClick: () => useUIStore.getState().toggleFocusMode(),
    },
    {
      id: 'copilot-or-plugins',
      icon: hasAiCopilot ? (
        <Sparkles className="h-3.5 w-3.5" />
      ) : (
        <Puzzle className="h-3.5 w-3.5" />
      ),
      iconBgClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      badge: hasAiCopilot ? formatShortcut(platform, 'Shift+A') : pluginCount,
      title: hasAiCopilot
        ? t('starter.cards.copilot.title')
        : t('preferences.plugins'),
      description: hasAiCopilot
        ? t('starter.cards.copilot.description')
        : t('preferences.plugins.installed'),
      onClick: () => {
        if (hasAiCopilot) {
          onOpenPlugin('ai-assistant')
        } else {
          useUIStore.getState().openPreferences('plugins')
        }
      },
    },
  ]

  return (
    <section className="space-y-2.5">
      <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        {t('starter.quickActionsTitle')}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(card => (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-start transition-all hover:border-brand/40 hover:bg-accent/40"
          >
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg',
                  card.iconBgClass
                )}
              >
                {card.icon}
              </span>
              <Kbd>{card.badge}</Kbd>
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">
                {card.title}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {card.description}
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

export function StarterExtensionsBento({
  pluginList,
  mainPages,
  rightPages,
  pluginWindows,
  appPaths,
  onOpenPlugin,
}: {
  pluginList: readonly PluginRecord[]
  mainPages: readonly PageContribution[]
  rightPages: readonly PageContribution[]
  pluginWindows: readonly WindowContribution[]
  appPaths: AppPathsInfo | null
  onOpenPlugin: (pluginId: string) => void
}) {
  const { t, i18n } = useTranslation()

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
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
                rightPages.some(p => p.pluginId === record.manifest.id) ||
                pluginWindows.some(w => w.pluginId === record.manifest.id)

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
                        className="h-4 font-mono text-[10px]"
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
                    onClick={() => onOpenPlugin(record.manifest.id)}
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
  )
}
