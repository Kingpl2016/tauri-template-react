import { LayoutGrid, Puzzle, Sun, Moon, Settings } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { cn } from '@/shared/lib/utils'
import { useTheme } from '@/core/hooks/use-theme'
import { useUIStore, type ActivitySection } from '@/core/store/ui-store'
import { executeCommand, useCommandContext } from '@/core/commands'
import { usePluginStore } from '@/core/plugin-runtime'

interface RailItem {
  id: ActivitySection
  labelKey: string
  icon: typeof LayoutGrid
}

const RAIL_ITEMS: readonly RailItem[] = [
  { id: 'workspace', labelKey: 'rail.workspace', icon: LayoutGrid },
  { id: 'plugins', labelKey: 'rail.plugins', icon: Puzzle },
] as const

export function ActivityRail({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const commandContext = useCommandContext()
  const activitySection = useUIStore(state => state.activitySection)
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const pluginCount = usePluginStore(state => Object.keys(state.records).length)
  const pluginActivities = usePluginStore(state => state.activityItems)

  const handleSelectSection = (section: ActivitySection) => {
    const store = useUIStore.getState()
    if (store.activitySection === section && store.leftSidebarVisible) {
      store.setLeftSidebarVisible(false)
      return
    }
    store.setActivitySection(section)
  }

  const handleToggleTheme = () => {
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        document.documentElement.classList.contains('dark'))
    setTheme(isDark ? 'light' : 'dark')
  }

  const handleOpenPreferences = async () => {
    const result = await executeCommand('open-preferences', commandContext)
    if (!result.success && result.error) {
      commandContext.showToast(result.error, 'error')
    }
  }

  return (
    <aside
      aria-label={t('rail.ariaLabel')}
      className={cn(
        'flex h-full w-12 shrink-0 flex-col items-center justify-between border-r border-border/60 bg-shell py-2.5',
        className
      )}
    >
      <div className="flex flex-col items-center gap-1.5">
        {RAIL_ITEMS.map(item => {
          const isActive = leftSidebarVisible && activitySection === item.id
          const Icon = item.icon
          const label = t(item.labelKey)

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSection(item.id)}
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              className={cn(
                'relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                isActive
                  ? 'bg-brand-soft text-brand'
                  : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
              )}
            >
              {isActive && (
                <span className="absolute -left-2 top-1.5 bottom-1.5 w-0.5 rounded-r-full bg-brand" />
              )}
              <Icon className="h-4 w-4" />
              {item.id === 'plugins' && pluginCount > 0 && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-brand" />
              )}
            </button>
          )
        })}

        {pluginActivities.length > 0 && (
          <div className="my-1 h-px w-5 bg-border/70" />
        )}

        {pluginActivities.map(item => {
          const sectionId = `plugin:${item.key}`
          const isActive = leftSidebarVisible && activitySection === sectionId
          const Icon = item.icon
          const itemLabel = resolvePluginText(
            t,
            item.pluginId,
            item.labelKey,
            item.label
          )

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onActivate}
              title={itemLabel}
              aria-label={itemLabel}
              aria-pressed={isActive}
              className={cn(
                'relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                isActive
                  ? 'bg-brand-soft text-brand'
                  : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
              )}
            >
              {isActive && (
                <span className="absolute -left-2 top-1.5 bottom-1.5 w-0.5 rounded-r-full bg-brand" />
              )}
              {Icon ? (
                <Icon className="h-4 w-4" />
              ) : (
                <span className="text-[11px] font-semibold uppercase">
                  {item.iconText ?? itemLabel.slice(0, 2)}
                </span>
              )}
              {item.badge !== undefined && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-3.5 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-semibold text-brand-foreground">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggleTheme}
          title={t('rail.toggleTheme')}
          aria-label={t('rail.toggleTheme')}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
        >
          <Sun className="hidden h-4 w-4 dark:block" />
          <Moon className="block h-4 w-4 dark:hidden" />
        </button>

        <button
          type="button"
          onClick={handleOpenPreferences}
          title={t('titlebar.settings')}
          aria-label={t('titlebar.settings')}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </aside>
  )
}
