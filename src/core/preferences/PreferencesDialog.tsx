import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Info, Palette, Puzzle, Search, Settings, Zap } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/shared/lib/utils'
import { resolvePluginText } from '@/core/i18n'
import { useUIStore } from '@/core/store/ui-store'
import { PluginBoundary, usePluginStore } from '@/core/plugin-runtime'
import { AboutPane } from './panes/AboutPane'
import { AdvancedPane } from './panes/AdvancedPane'
import { AppearancePane } from './panes/AppearancePane'
import { GeneralPane } from './panes/GeneralPane'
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
  {
    id: 'about',
    labelKey: 'preferences.about',
    icon: Info,
    component: AboutPane,
  },
]

export function PreferencesDialog() {
  const { t } = useTranslation()
  const [searchQuery, setSearchQuery] = useState('')
  const preferencesOpen = useUIStore(state => state.preferencesOpen)
  const activePane = useUIStore(state => state.preferencesTab)
  const setPreferencesOpen = useUIStore(state => state.setPreferencesOpen)
  const setPreferencesTab = useUIStore(state => state.setPreferencesTab)
  const pluginPanes = usePluginStore(state => state.preferencePanes)

  const getPaneTitle = (pane?: {
    pluginId?: string
    labelKey?: string
    label?: string
  }): string => {
    if (!pane) return ''
    if (pane.pluginId) {
      return resolvePluginText(
        t,
        pane.pluginId,
        pane.labelKey,
        pane.label ?? ''
      )
    }
    if (pane.labelKey) return t(pane.labelKey)
    return pane.label ?? ''
  }

  const normalizedSearch = searchQuery.trim().toLowerCase()
  const filteredBuiltins = builtinPanes.filter(item =>
    normalizedSearch
      ? getPaneTitle(item).toLowerCase().includes(normalizedSearch)
      : true
  )
  const filteredPlugins = pluginPanes.filter(item =>
    normalizedSearch
      ? getPaneTitle(item).toLowerCase().includes(normalizedSearch)
      : true
  )

  const allPanes = [...builtinPanes, ...pluginPanes]
  const currentPane = allPanes.find(p => p.id === activePane) ?? builtinPanes[0]
  const ActiveComponent = currentPane?.component
  const CurrentIcon = currentPane?.icon ?? Settings

  return (
    <Dialog open={preferencesOpen} onOpenChange={setPreferencesOpen}>
      <DialogContent className="flex max-h-[86vh] w-[94vw] max-w-[920px] flex-col overflow-hidden rounded-2xl border-border/80 bg-canvas p-0 font-sans shadow-xl sm:max-w-[920px] md:h-[620px] md:flex-row">
        <DialogTitle className="sr-only">{t('preferences.title')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('preferences.description')}
        </DialogDescription>

        {/* Left Navigation Sidebar */}
        <aside className="flex w-full shrink-0 flex-col gap-3 border-b border-border/60 bg-shell/85 p-3 md:w-56 md:border-r md:border-b-0">
          <div className="hidden px-2 pt-1 md:block">
            <div className="text-xs font-semibold tracking-tight text-foreground">
              {t('preferences.title')}
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {t('preferences.description')}
            </div>
          </div>

          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('preferences.searchPlaceholder')}
              className="h-7 bg-canvas/80 pl-7 text-xs"
            />
          </div>

          <nav
            aria-label={t('preferences.title')}
            className="flex gap-1 overflow-x-auto md:flex-col md:overflow-x-visible md:overflow-y-auto"
          >
            {filteredBuiltins.map(item => {
              const Icon = item.icon
              const isActive = currentPane?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreferencesTab(item.id)}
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

            {filteredPlugins.length > 0 && (
              <>
                <div className="mx-1 my-1 hidden h-px bg-border/60 md:block" />
                <div className="hidden px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase md:block">
                  {t('preferences.pluginGroupLabel')}
                </div>
              </>
            )}

            {filteredPlugins.map(item => {
              const Icon = item.icon
              const isActive = currentPane?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreferencesTab(item.id)}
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

            {filteredBuiltins.length === 0 && filteredPlugins.length === 0 && (
              <div className="px-2 py-3 text-[11px] text-muted-foreground">
                {t('preferences.noMatchingPanes')}
              </div>
            )}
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
            <Suspense fallback={null}>
              {ActiveComponent &&
                currentPane &&
                ('pluginId' in currentPane ? (
                  <PluginBoundary pluginId={currentPane.pluginId}>
                    <ActiveComponent />
                  </PluginBoundary>
                ) : (
                  <ActiveComponent />
                ))}
            </Suspense>
          </div>
        </main>
      </DialogContent>
    </Dialog>
  )
}
