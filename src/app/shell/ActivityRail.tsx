import { startTransition, type ReactNode } from 'react'
import { LayoutGrid, Puzzle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore, type ActivitySection } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { SidebarUtilityActions } from './SidebarUtilityActions'

interface RailItem {
  id: ActivitySection
  labelKey: string
  icon: typeof LayoutGrid
}

const RAIL_ITEMS: readonly RailItem[] = [
  { id: 'workspace', labelKey: 'rail.workspace', icon: LayoutGrid },
  { id: 'plugins', labelKey: 'rail.plugins', icon: Puzzle },
] as const

function ActivityRailButton({
  label,
  isActive,
  isHorizontal,
  side,
  onClick,
  children,
}: {
  label: string
  isActive: boolean
  isHorizontal: boolean
  side: 'left' | 'right'
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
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
      {isActive && !isHorizontal && (
        <span
          className={cn(
            'absolute top-1.5 bottom-1.5 w-0.5 bg-brand',
            side === 'left'
              ? '-left-2 rounded-r-full'
              : '-right-2 rounded-l-full'
          )}
        />
      )}
      {children}
    </button>
  )
}

export function ActivityRail({
  className,
  orientation = 'vertical',
  side = 'left',
}: {
  className?: string
  orientation?: 'vertical' | 'horizontal'
  side?: 'left' | 'right'
}) {
  const { t } = useTranslation()
  const activitySection = useUIStore(state => state.activitySection)
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const pluginCount = usePluginStore(state => Object.keys(state.records).length)
  const pluginActivities = usePluginStore(state => state.activityItems)

  const handleSelectSection = (section: ActivitySection) => {
    startTransition(() => {
      const store = useUIStore.getState()
      if (store.activitySection === section && store.leftSidebarVisible) {
        store.setLeftSidebarVisible(false)
        return
      }
      store.setActivitySection(section)
    })
  }

  const isHorizontal = orientation === 'horizontal'

  return (
    <aside
      aria-label={t('rail.ariaLabel')}
      data-orientation={orientation}
      className={cn(
        'flex shrink-0 items-center justify-between bg-shell',
        isHorizontal
          ? 'h-10 w-full flex-row border-b border-border/60 px-2'
          : cn(
              'h-full w-12 flex-col py-2.5',
              side === 'left'
                ? 'border-r border-border/60'
                : 'border-l border-border/60'
            ),
        className
      )}
    >
      <div
        className={cn(
          'flex items-center gap-1.5',
          isHorizontal ? 'flex-row' : 'flex-col'
        )}
      >
        {RAIL_ITEMS.map(item => {
          const isActive = leftSidebarVisible && activitySection === item.id
          const Icon = item.icon
          const label = t(item.labelKey)

          return (
            <ActivityRailButton
              key={item.id}
              label={label}
              isActive={isActive}
              isHorizontal={isHorizontal}
              side={side}
              onClick={() => handleSelectSection(item.id)}
            >
              <Icon className="h-4 w-4" />
              {item.id === 'plugins' && pluginCount > 0 && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-brand" />
              )}
            </ActivityRailButton>
          )
        })}

        {pluginActivities.length > 0 && (
          <div
            className={cn(
              'bg-border/70',
              isHorizontal ? 'mx-1 h-4 w-px' : 'my-1 h-px w-5'
            )}
          />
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
            <ActivityRailButton
              key={item.key}
              label={itemLabel}
              isActive={isActive}
              isHorizontal={isHorizontal}
              side={side}
              onClick={item.onActivate}
            >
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
            </ActivityRailButton>
          )
        })}
      </div>

      <SidebarUtilityActions
        orientation={isHorizontal ? 'horizontal' : 'vertical'}
      />
    </aside>
  )
}
