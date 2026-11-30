import { Command, Maximize2, Puzzle, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Kbd } from '@/components/ui/kbd'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { useUIStore } from '@/core/store/ui-store'
import { usePluginStore } from '@/core/plugin-runtime'

export function WorkspaceStarter() {
  const { t } = useTranslation()
  const platform = usePlatform()
  const pluginCount = usePluginStore(state => Object.keys(state.records).length)
  const canvasStyle = useUIStore(state => state.canvasStyle)

  const commandShortcut = formatShortcut(platform, 'K')
  const focusShortcut = formatShortcut(platform, '\\')

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-6 py-10 select-none">
      <div className="w-full max-w-xl space-y-8 text-center">
        <div className="space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft text-brand shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>

          <div className="flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {t('starter.pluginCount', { count: pluginCount })}
            </span>
            <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-[11px] text-muted-foreground">
              {canvasStyle === 'floating'
                ? t('preferences.appearance.canvasStyle.floating')
                : t('preferences.appearance.canvasStyle.flush')}
            </span>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {t('starter.title')}
          </h1>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
            {t('starter.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 text-start sm:grid-cols-3">
          <button
            type="button"
            onClick={() => useUIStore.getState().setCommandPaletteOpen(true)}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/80 p-3.5 transition-all hover:border-brand/40 hover:bg-accent/50"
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
            onClick={() => useUIStore.getState().setActivitySection('plugins')}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/80 p-3.5 transition-all hover:border-brand/40 hover:bg-accent/50"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Puzzle className="h-3.5 w-3.5" />
              </span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                {pluginCount}
              </span>
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">
                {t('starter.cards.plugins.title')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('starter.cards.plugins.description')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => useUIStore.getState().toggleFocusMode()}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/80 p-3.5 transition-all hover:border-brand/40 hover:bg-accent/50"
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
        </div>

        <p className="text-[11px] text-muted-foreground/80">
          {t('starter.resizeHint')}
        </p>
      </div>
    </div>
  )
}
