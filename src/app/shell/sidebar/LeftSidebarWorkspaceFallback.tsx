import { Home, Palette, Puzzle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PageContribution } from '@/core/plugin-api'
import { resolvePluginText } from '@/core/i18n'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'

function SidebarPageItem({
  page,
  isActive,
  activeTone = 'strong',
  trailingLabel,
  onSelect,
}: {
  page: PageContribution
  isActive: boolean
  activeTone?: 'strong' | 'soft'
  trailingLabel?: string
  onSelect: () => void
}) {
  const { t } = useTranslation()
  const Icon = page.icon ?? Puzzle

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors',
        isActive
          ? cn(
              'font-medium text-brand',
              activeTone === 'strong' ? 'bg-brand-soft' : 'bg-brand-soft/60'
            )
          : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          {resolvePluginText(t, page.pluginId, page.titleKey, page.title)}
        </span>
      </span>
      {trailingLabel && (
        <span className="text-[10px] text-muted-foreground/70">
          {trailingLabel}
        </span>
      )}
    </button>
  )
}

export function LeftSidebarWorkspaceFallback() {
  const { t } = useTranslation()
  const mainPages = usePluginStore(state => state.pages['main-content'])
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const activeMainKey = usePluginStore(
    state => state.activePageKeys['main-content']
  )
  const activeRightKey = usePluginStore(
    state => state.activePageKeys['right-sidebar']
  )
  const appPaths = usePluginStore(state => state.appPaths)

  return (
    <div className="flex flex-1 flex-col justify-between p-3">
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('sidebar.workspaceSection')}
          </div>
          <button
            type="button"
            onClick={() =>
              useUIStore.getState().setActivitySection('workspace')
            }
            className="flex w-full items-center justify-between rounded-lg bg-foreground/6 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/10"
          >
            <span className="flex items-center gap-2">
              <Home className="h-3.5 w-3.5 text-brand" />
              {t('sidebar.launchpadItem')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => useUIStore.getState().openPreferences('appearance')}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Palette className="h-3.5 w-3.5" />
              {t('sidebar.appearanceShortcut')}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('sidebar.pagesSection')}
          </div>
          {mainPages.length === 0 && rightPages.length === 0 ? (
            <div className="rounded-lg px-2.5 py-1.5 text-[11px] text-muted-foreground">
              {t('sidebar.noPages')}
            </div>
          ) : (
            <>
              {mainPages.map(page => (
                <SidebarPageItem
                  key={page.key}
                  page={page}
                  isActive={page.key === activeMainKey}
                  onSelect={() =>
                    usePluginStore
                      .getState()
                      .setActivePageKey('main-content', page.key)
                  }
                />
              ))}
              {rightPages.map(page => (
                <SidebarPageItem
                  key={page.key}
                  page={page}
                  isActive={page.key === activeRightKey}
                  activeTone="soft"
                  trailingLabel="R"
                  onSelect={() => {
                    usePluginStore
                      .getState()
                      .setActivePageKey('right-sidebar', page.key)
                    useUIStore.getState().openRightPane(page.key)
                  }}
                />
              ))}
            </>
          )}
        </div>
      </div>

      {appPaths && (
        <div className="rounded-xl border border-border/70 bg-canvas/70 px-2.5 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">
              {appPaths.is_portable
                ? t('preferences.plugins.portableMode')
                : t('preferences.plugins.systemMode')}
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </div>
        </div>
      )}
    </div>
  )
}
