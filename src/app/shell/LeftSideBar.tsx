import { Suspense, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Columns2,
  Home,
  Minimize2,
  Palette,
  PanelBottom,
  PanelRight,
  Puzzle,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { resolveManifestText, resolvePluginText } from '@/core/i18n'
import {
  PluginBoundary,
  PluginSlot,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { ActivityRail } from './ActivityRail'
import { DOCK_VIEW_DND_MIME } from './DockContainer'
import { SidebarUtilityActions } from './SidebarUtilityActions'
import {
  type LeftNavItem,
  openPluginTarget,
  useLeftNavGroups,
} from './left-nav-model'
import { type RoutedDockItem, useZoneCatalog } from './view-routing'

interface LeftSideBarProps {
  children?: React.ReactNode
  className?: string
}

function LeftSidebarWorkspaceFallback() {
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
              {mainPages.map(page => {
                const Icon = page.icon ?? Puzzle
                const isActive = page.key === activeMainKey
                return (
                  <button
                    key={page.key}
                    type="button"
                    onClick={() =>
                      usePluginStore
                        .getState()
                        .setActivePageKey('main-content', page.key)
                    }
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors',
                      isActive
                        ? 'bg-brand-soft font-medium text-brand'
                        : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {resolvePluginText(
                          t,
                          page.pluginId,
                          page.titleKey,
                          page.title
                        )}
                      </span>
                    </span>
                  </button>
                )
              })}
              {rightPages.map(page => {
                const Icon = page.icon ?? Puzzle
                const isActive = page.key === activeRightKey
                return (
                  <button
                    key={page.key}
                    type="button"
                    onClick={() => {
                      usePluginStore
                        .getState()
                        .setActivePageKey('right-sidebar', page.key)
                      useUIStore.getState().openRightPane(page.key)
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors',
                      isActive
                        ? 'bg-brand-soft/60 font-medium text-brand'
                        : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {resolvePluginText(
                          t,
                          page.pluginId,
                          page.titleKey,
                          page.title
                        )}
                      </span>
                    </span>
                    <span className="text-[10px] text-muted-foreground/70">
                      R
                    </span>
                  </button>
                )
              })}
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

function LeftSidebarPluginsView() {
  const { t, i18n } = useTranslation()
  const records = usePluginStore(state => state.records)
  const pluginList = Object.values(records)

  return (
    <div className="flex flex-1 flex-col justify-between p-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('rail.plugins')}
          </span>
          <span className="tabular-nums text-[11px] text-muted-foreground">
            {pluginList.length}
          </span>
        </div>

        {pluginList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-canvas/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
            {t('sidebar.noPlugins')}
          </div>
        ) : (
          <div className="space-y-1">
            {pluginList.map(record => (
              <button
                key={record.manifest.id}
                type="button"
                onClick={() => openPluginTarget(record.manifest.id)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors hover:bg-foreground/6"
              >
                <span className="truncate font-medium text-foreground">
                  {resolveManifestText(
                    record.manifest.nameI18n,
                    record.manifest.name,
                    i18n.language
                  )}
                </span>
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {record.status}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => useUIStore.getState().openPreferences('plugins')}
        className="w-full rounded-lg border border-border/70 bg-canvas/80 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
      >
        {t('sidebar.managePlugins')}
      </button>
    </div>
  )
}

function DockedLeftViewsList({
  dockedLeftViews,
}: {
  dockedLeftViews: readonly RoutedDockItem[]
}) {
  const { t } = useTranslation()
  if (dockedLeftViews.length === 0) return null

  return (
    <div className="space-y-2 border-t border-border/60 p-2">
      {dockedLeftViews.map(item => {
        const ViewComponent = item.component
        const title =
          item.isBuiltin && item.titleKey
            ? t(item.titleKey)
            : resolvePluginText(t, item.pluginId, item.titleKey, item.title)
        return (
          <section
            key={item.key}
            data-docked-left-view={item.key}
            className="flex min-h-[200px] flex-col overflow-hidden rounded-lg border border-border/70 bg-canvas/80"
          >
            <div className="flex h-7 shrink-0 items-center justify-between gap-1 border-b border-border/60 bg-shell/50 px-2 text-[11px]">
              <span className="truncate font-medium text-foreground">
                {title}
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  title={t('layout.moveToRightDock')}
                  aria-label={t('layout.moveToRightDock')}
                  onClick={() =>
                    useUIStore
                      .getState()
                      .moveViewToZone(item.key, 'right-sidebar')
                  }
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <PanelRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={t('layout.moveToBottomPanel')}
                  aria-label={t('layout.moveToBottomPanel')}
                  onClick={() =>
                    useUIStore
                      .getState()
                      .moveViewToZone(item.key, 'bottom-panel')
                  }
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <PanelBottom className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {item.isBuiltin ? (
                <Suspense fallback={null}>
                  <ViewComponent />
                </Suspense>
              ) : (
                <PluginBoundary pluginId={item.pluginId}>
                  <Suspense fallback={null}>
                    <ViewComponent />
                  </Suspense>
                </PluginBoundary>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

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

function LeftSidebarTreeView({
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

export function LeftSideBar({ children, className }: LeftSideBarProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const leftNavMode = useUIStore(state => state.leftNavMode)
  const activitySection = useUIStore(state => state.activitySection)
  const activityBarPosition = useUIStore(state => state.activityBarPosition)
  const primarySideBarPosition = useUIStore(
    state => state.primarySideBarPosition
  )
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const activityItems = usePluginStore(state => state.activityItems)
  const dockedLeftViews = useZoneCatalog('left-sidebar')
  const isFloating = canvasStyle === 'floating' && !focusMode

  const activePluginActivity = activitySection.startsWith('plugin:')
    ? activityItems.find(item => `plugin:${item.key}` === activitySection)
    : undefined
  const PluginSidebarView = activePluginActivity?.sidebarComponent

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(DOCK_VIEW_DND_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (!isDragOver) setIsDragOver(true)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    setIsDragOver(false)
    const raw = event.dataTransfer.getData(DOCK_VIEW_DND_MIME)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as { pageKey?: string; fromZone?: string }
      if (parsed.pageKey && parsed.fromZone !== 'left-sidebar') {
        event.preventDefault()
        useUIStore.getState().moveViewToZone(parsed.pageKey, 'left-sidebar')
      }
    } catch {
      // Ignore invalid drag payload
    }
  }

  return (
    <div
      data-dock-zone="left-sidebar"
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={cn(
        'flex h-full flex-col overflow-hidden bg-shell',
        !isFloating &&
          (primarySideBarPosition === 'left'
            ? 'border-r border-border/60'
            : 'border-l border-border/60'),
        isDragOver && 'ring-2 ring-inset ring-brand/60',
        className
      )}
    >
      {!focusMode &&
        leftNavMode === 'dual' &&
        activityBarPosition === 'top' && (
          <ActivityRail
            orientation="horizontal"
            side={primarySideBarPosition}
          />
        )}

      {children ??
        (leftNavMode === 'tree' ? (
          <LeftSidebarTreeView dockedLeftViews={dockedLeftViews} />
        ) : (
          <>
            <div
              className={cn(
                'flex min-h-0 flex-1 flex-col overflow-y-auto',
                activitySection !== 'workspace' && 'hidden'
              )}
            >
              <PluginSlot
                name="left-sidebar"
                fallback={<LeftSidebarWorkspaceFallback />}
              />

              <DockedLeftViewsList dockedLeftViews={dockedLeftViews} />
            </div>
            {activitySection === 'plugins' && <LeftSidebarPluginsView />}
            {activePluginActivity && PluginSidebarView && (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <PluginBoundary
                  key={activePluginActivity.key}
                  pluginId={activePluginActivity.pluginId}
                >
                  <Suspense fallback={null}>
                    <PluginSidebarView />
                  </Suspense>
                </PluginBoundary>
              </div>
            )}
          </>
        ))}
    </div>
  )
}
