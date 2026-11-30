import { Suspense, useState } from 'react'
import { ChevronRight, PanelLeftOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { PluginBoundary } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { SidebarUtilityActions } from './SidebarUtilityActions'
import { type LeftNavItem, useLeftNavGroups } from './left-nav-model'

interface CompactNavRailProps {
  side?: 'left' | 'right'
  className?: string
}

function CompactMenuTree({
  items,
  depth = 0,
  onAfterSelect,
}: {
  items: readonly LeftNavItem[]
  depth?: number
  onAfterSelect: () => void
}) {
  return (
    <div className="space-y-0.5">
      {items.map(item => {
        const Icon = item.icon
        const hasChildren = Boolean(item.children && item.children.length > 0)
        return (
          <div key={item.id}>
            <button
              type="button"
              onClick={() => {
                item.onSelect()
                if (!item.sidebarComponent) {
                  onAfterSelect()
                }
              }}
              style={
                depth > 0 ? { paddingLeft: `${8 + depth * 12}px` } : undefined
              }
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-xs transition-colors',
                item.active
                  ? 'bg-brand-soft font-medium text-brand'
                  : 'text-foreground hover:bg-accent'
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {item.badge !== undefined && (
                  <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-medium text-brand">
                    {item.badge}
                  </span>
                )}
                {item.tag && (
                  <span className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                    {item.tag}
                  </span>
                )}
                {hasChildren && (
                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                )}
              </span>
            </button>

            {hasChildren && item.children && (
              <CompactMenuTree
                items={item.children}
                depth={depth + 1}
                onAfterSelect={onAfterSelect}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Fixed-width compact icon mini-rail (`leftNavMode === 'compact'`).
 * Opens multi-level submenus and plugin sidebar views inside floating Popovers.
 */
export function CompactNavRail({
  side = 'left',
  className,
}: CompactNavRailProps) {
  const { t } = useTranslation()
  const groups = useLeftNavGroups()
  const [openGroupId, setOpenGroupId] = useState<string | null>(null)
  const [activeSidebarItem, setActiveSidebarItem] =
    useState<LeftNavItem | null>(null)

  const popoverSide = side === 'left' ? 'right' : 'left'

  return (
    <aside
      aria-label={t('rail.ariaLabel')}
      data-nav-mode="compact"
      className={cn(
        'flex h-full w-12 shrink-0 flex-col items-center justify-between bg-shell py-2.5',
        side === 'left'
          ? 'border-r border-border/60'
          : 'border-l border-border/60',
        className
      )}
    >
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => useUIStore.getState().setLeftNavMode('tree')}
          title={t('sidebar.expandTree')}
          aria-label={t('sidebar.expandTree')}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>

        <div className="my-0.5 h-px w-5 bg-border/70" />

        {groups.map(group => {
          const Icon = group.icon
          const isOpen = openGroupId === group.id
          const hasActiveItem = group.items.some(item => item.active)
          const SidebarPluginView =
            activeSidebarItem?.pluginId &&
            group.items.some(i => i.id === activeSidebarItem.id)
              ? activeSidebarItem.sidebarComponent
              : undefined

          return (
            <Popover
              key={group.id}
              open={isOpen}
              onOpenChange={nextOpen => {
                setOpenGroupId(nextOpen ? group.id : null)
                if (!nextOpen) {
                  setActiveSidebarItem(null)
                }
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title={group.label}
                  aria-label={group.label}
                  aria-expanded={isOpen}
                  className={cn(
                    'relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                    isOpen || hasActiveItem
                      ? 'bg-brand-soft text-brand'
                      : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {group.badge !== undefined && (
                    <span className="absolute -right-0.5 -top-0.5 flex min-w-3.5 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-semibold text-brand-foreground tabular-nums">
                      {group.badge}
                    </span>
                  )}
                </button>
              </PopoverTrigger>

              <PopoverContent
                side={popoverSide}
                align="start"
                sideOffset={8}
                className={cn(
                  'p-2 text-xs',
                  SidebarPluginView ? 'w-72' : 'w-60'
                )}
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-border/60 px-1.5 pb-1.5">
                  <span className="text-[11px] font-semibold text-foreground">
                    {SidebarPluginView && activeSidebarItem
                      ? activeSidebarItem.label
                      : group.label}
                  </span>
                  {SidebarPluginView && (
                    <button
                      type="button"
                      onClick={() => setActiveSidebarItem(null)}
                      className="text-[11px] text-brand hover:underline"
                    >
                      {t('common.back')}
                    </button>
                  )}
                </div>

                {SidebarPluginView && activeSidebarItem?.pluginId ? (
                  <div className="max-h-80 overflow-y-auto">
                    <PluginBoundary pluginId={activeSidebarItem.pluginId}>
                      <Suspense fallback={null}>
                        <SidebarPluginView />
                      </Suspense>
                    </PluginBoundary>
                  </div>
                ) : group.items.length === 0 ? (
                  <div className="px-2 py-2 text-[11px] text-muted-foreground">
                    {t('sidebar.emptyGroup')}
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    <CompactMenuTree
                      items={group.items.map(item =>
                        item.sidebarComponent
                          ? {
                              ...item,
                              onSelect: () => {
                                item.onSelect()
                                setActiveSidebarItem(item)
                              },
                            }
                          : item
                      )}
                      onAfterSelect={() => setOpenGroupId(null)}
                    />
                  </div>
                )}
              </PopoverContent>
            </Popover>
          )
        })}
      </div>

      <SidebarUtilityActions orientation="vertical" />
    </aside>
  )
}
