import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Palette, Puzzle, Settings, Zap } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/shared/lib/utils'
import { useUIStore } from '@/core/store/ui-store'
import { PluginBoundary, usePluginStore } from '@/core/plugin-runtime'
import { GeneralPane } from './panes/GeneralPane'
import { AppearancePane } from './panes/AppearancePane'
import { AdvancedPane } from './panes/AdvancedPane'
import { PluginsPane } from './panes/PluginsPane'

const builtinPanes = [
  {
    id: 'general',
    labelKey: 'preferences.general',
    icon: Settings,
    component: GeneralPane,
  },
  {
    id: 'appearance',
    labelKey: 'preferences.appearance',
    icon: Palette,
    component: AppearancePane,
  },
  {
    id: 'plugins',
    labelKey: 'preferences.plugins',
    icon: Puzzle,
    component: PluginsPane,
  },
  {
    id: 'advanced',
    labelKey: 'preferences.advanced',
    icon: Zap,
    component: AdvancedPane,
  },
]

export function PreferencesDialog() {
  const { t } = useTranslation()
  const [activePane, setActivePane] = useState<string>('general')
  const preferencesOpen = useUIStore(state => state.preferencesOpen)
  const setPreferencesOpen = useUIStore(state => state.setPreferencesOpen)
  const pluginPanes = usePluginStore(state => state.preferencePanes)

  const allPanes = [...builtinPanes, ...pluginPanes]
  const currentPane = allPanes.find(p => p.id === activePane) ?? builtinPanes[0]
  const ActiveComponent = currentPane?.component
  const CurrentIcon = currentPane?.icon ?? Settings

  const getPaneTitle = (pane?: {
    labelKey?: string
    label?: string
  }): string => {
    if (!pane) return ''
    if (pane.labelKey) return t(pane.labelKey)
    return pane.label ?? ''
  }

  return (
    <Dialog open={preferencesOpen} onOpenChange={setPreferencesOpen}>
      <DialogContent className="flex max-h-[86vh] w-[94vw] max-w-[920px] flex-col overflow-hidden rounded-2xl border-border/80 bg-canvas p-0 font-sans shadow-xl sm:max-w-[920px] md:h-[620px] md:flex-row">
        <DialogTitle className="sr-only">{t('preferences.title')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('preferences.description')}
        </DialogDescription>

        {/* Left Navigation Sidebar */}
        <aside className="flex w-full shrink-0 flex-col gap-3 border-b border-border/60 bg-shell/85 p-3 md:w-52 md:border-r md:border-b-0">
          <div className="hidden px-2 pt-1 md:block">
            <div className="text-xs font-semibold tracking-tight text-foreground">
              {t('preferences.title')}
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {t('preferences.description')}
            </div>
          </div>

          <nav
            aria-label={t('preferences.title')}
            className="flex gap-1 overflow-x-auto md:flex-col md:overflow-x-visible"
          >
            {builtinPanes.map(item => {
              const Icon = item.icon
              const isActive = currentPane?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePane(item.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors',
                    isActive
                      ? 'bg-brand-soft font-medium text-brand'
                      : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{getPaneTitle(item)}</span>
                </button>
              )
            })}

            {pluginPanes.length > 0 && (
              <div className="mx-1 my-1 hidden h-px bg-border/60 md:block" />
            )}

            {pluginPanes.map(item => {
              const Icon = item.icon
              const isActive = currentPane?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePane(item.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors',
                    isActive
                      ? 'bg-brand-soft font-medium text-brand'
                      : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{getPaneTitle(item)}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Right Main Content */}
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas">
          <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border/60 px-6">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <CurrentIcon className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {getPaneTitle(currentPane)}
            </h2>
          </header>

          <div className="flex-1 overflow-y-auto p-6">
            {ActiveComponent &&
              currentPane &&
              ('pluginId' in currentPane ? (
                <PluginBoundary pluginId={currentPane.pluginId}>
                  <ActiveComponent />
                </PluginBoundary>
              ) : (
                <ActiveComponent />
              ))}
          </div>
        </main>
      </DialogContent>
    </Dialog>
  )
}
