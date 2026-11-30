import { Suspense, useState } from 'react'
import { ChevronDown, ChevronRight, Columns2, Minimize2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  PluginBoundary,
  PluginSlot,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { SidebarUtilityActions } from '../SidebarUtilityActions'
import { type LeftNavItem, useLeftNavGroups } from '../left-nav-model'
import type { RoutedDockItem } from '../view-routing'
import { DockedLeftViewsList } from './DockedLeftViewsList'

function TreeMenuNode({
  item,
  depth = 0,
  expandedItems,
  onToggleExpand,
}: {
  item: LeftNavItem
  depth?: number
  expandedItems: Record<string, boolean>
  onToggleExpand: (id: string) => void
}) {
  const Icon = item.icon
  const hasChildren = Boolean(item.children && item.children.length > 0)
  const hasSidebar = Boolean(item.sidebarComponent && item.pluginId)
  const isExpandable = hasChildren || hasSidebar
  const isExpanded = Boolean(expandedItems[item.id])
  const SidebarComponent = item.sidebarComponent

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          item.onSelect()
          if (isExpandable) {
            onToggleExpand(item.id)
          }
        }}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        className={cn(
          'flex w-full items-center justify-between gap-1.5 rounded-lg py-1.5 pr-2 text-start text-xs transition-colors',
          item.active
            ? 'bg-brand-soft font-medium text-brand'
            : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {isExpandable ? (
            isExpanded ? (
              <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
            ) : (
              <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />
            )
          ) : null}
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {item.badge !== undefined && (
            <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-medium text-brand tabular-nums">
              {item.badge}
            </span>
          )}
          {item.tag && (
            <span className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
              {item.tag}
            </span>
          )}
        </span>
      </button>

      {hasChildren && isExpanded && item.children && (
        <div className="mt-0.5 space-y-0.5">
          {item.children.map(child => (
            <TreeMenuNode
              key={child.id}
              item={child}
              depth={depth + 1}
              expandedItems={expandedItems}
              onToggleExpand={onToggleExpand}
            />
          ))}
        </div>
      )}

      {hasSidebar && isExpanded && SidebarComponent && item.pluginId && (
        <div className="my-1 ml-3 overflow-hidden rounded-lg border border-border/60 bg-canvas/70">
          <PluginBoundary pluginId={item.pluginId}>
            <Suspense fallback={null}>
              <SidebarComponent />
            </Suspense>
          </PluginBoundary>
        </div>
      )}
    </div>
  )
}

export function LeftSidebarTreeView({
  dockedLeftViews,
}: {
  dockedLeftViews: readonly RoutedDockItem[]
}) {
  const { t } = useTranslation()
  const groups = useLeftNavGroups()
  const appPaths = usePluginStore(state => state.appPaths)
  const leftSlots = usePluginStore(state => state.slots['left-sidebar'])
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {}
  )
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>(
    {}
  )

  const toggleGroup = (id: string, current: boolean) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !current }))
  }

  const toggleItem = (id: string) => {
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div
      data-nav-mode="tree"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/60 px-2.5">
        <span className="truncate text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('sidebar.navigationTitle')}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => useUIStore.getState().setLeftNavMode('dual')}
            title={t('layout.leftNavMode.dual')}
            aria-label={t('layout.leftNavMode.dual')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => useUIStore.getState().setLeftNavMode('compact')}
            title={t('sidebar.collapseCompact')}
            aria-label={t('sidebar.collapseCompact')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
        {groups.map(group => {
          const isExpanded =
            expandedGroups[group.id] ?? group.defaultExpanded ?? true
          const GroupIcon = group.icon
          return (
            <section key={group.id} className="space-y-1">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleGroup(group.id, isExpanded)}
                className="flex w-full items-center justify-between rounded-md px-1.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:bg-foreground/5 hover:text-foreground"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0" />
                  )}
                  <GroupIcon className="h-3 w-3 shrink-0 opacity-80" />
                  <span className="truncate">{group.label}</span>
                </span>
                {group.badge !== undefined && (
                  <span className="tabular-nums text-[10px] opacity-80">
                    {group.badge}
                  </span>
                )}
              </button>

              {isExpanded && (
                <div className="space-y-0.5 pl-1">
                  {group.items.length === 0 ? (
                    <div className="px-2 py-1 text-[11px] text-muted-foreground">
                      {t('sidebar.emptyGroup')}
                    </div>
                  ) : (
                    group.items.map(item => (
                      <TreeMenuNode
                        key={item.id}
                        item={item}
                        expandedItems={expandedItems}
                        onToggleExpand={toggleItem}
                      />
                    ))
                  )}
                </div>
              )}
            </section>
          )
        })}

        {leftSlots.length > 0 && (
          <div className="border-t border-border/60 pt-2">
            <PluginSlot name="left-sidebar" />
          </div>
        )}

        <DockedLeftViewsList dockedLeftViews={dockedLeftViews} />
      </div>

      <aside
        aria-label={t('rail.ariaLabel')}
        className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 px-2.5 py-1.5"
      >
        {appPaths ? (
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">
              {appPaths.is_portable
                ? t('preferences.plugins.portableMode')
                : t('preferences.plugins.systemMode')}
            </span>
          </span>
        ) : (
          <span />
        )}
        <SidebarUtilityActions orientation="horizontal" />
      </aside>
    </div>
  )
}
