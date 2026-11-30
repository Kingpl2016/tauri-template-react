import { Fragment, Suspense, useState, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Layers,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
  Plus,
  Puzzle,
  Rows2,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  DockZone,
  PluginReactComponent,
  RightDockMode,
} from '@/core/plugin-api'
import { resolvePluginText } from '@/core/i18n'
import { PluginBoundary } from '@/core/plugin-runtime'
import type { RightDockPaneInstance } from '@/core/store/ui-store'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'

export interface DockCatalogItem {
  key: string
  pluginId: string
  title: string
  titleKey?: string
  icon?: LucideIcon
  component: PluginReactComponent
  keepAlive: boolean
  allowMultiple: boolean
  isBuiltin?: boolean
}

export const DOCK_VIEW_DND_MIME = 'application/x-app-dock-view'

interface DockContainerProps {
  zone: DockZone
  orientation?: 'vertical' | 'horizontal'
  mode: RightDockMode
  catalog: readonly DockCatalogItem[]
  panes: readonly RightDockPaneInstance[]
  activeInstanceId: string | null
  maxPanes?: number
  headerExtraActions?: ReactNode
  onSelectInstance: (instanceId: string) => void
  onOpenPage: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => void
  onCloseInstance: (instanceId: string) => void
  onToggleCollapsed?: (instanceId: string) => void
  onReorder: (instanceId: string, direction: 'up' | 'down') => void
  onReplacePage: (instanceId: string, pageKey: string) => void
  onModeChange: (mode: RightDockMode) => void
  onMoveView?: (pageKey: string, targetZone: DockZone) => void
  onPopoutView?: (pageKey: string) => void
}

function MoveViewButton({
  currentZone,
  pageKey,
  onMoveView,
}: {
  currentZone: DockZone
  pageKey: string
  onMoveView: (pageKey: string, targetZone: DockZone) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const targets = (
    [
      {
        zone: 'left-sidebar',
        labelKey: 'layout.moveToPrimarySidebar',
        icon: PanelLeft,
      },
      {
        zone: 'right-sidebar',
        labelKey: 'layout.moveToRightDock',
        icon: PanelRight,
      },
      {
        zone: 'bottom-panel',
        labelKey: 'layout.moveToBottomPanel',
        icon: PanelBottom,
      },
    ] as const
  ).filter(item => item.zone !== currentZone)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('layout.moveView')}
          aria-label={t('layout.moveView')}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <ArrowLeftRight className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 p-1">
        <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('layout.moveView')}
        </div>
        {targets.map(target => {
          const Icon = target.icon
          return (
            <button
              key={target.zone}
              type="button"
              onClick={() => {
                onMoveView(pageKey, target.zone)
                setOpen(false)
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-foreground transition-colors hover:bg-accent"
            >
              <Icon className="h-3.5 w-3.5 text-brand" />
              <span>{t(target.labelKey)}</span>
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

function PaneBody({
  item,
  instanceId,
}: {
  item: DockCatalogItem
  instanceId: string
}) {
  const Component = item.component
  const content = (
    <Suspense fallback={null}>
      <Component instanceId={instanceId} />
    </Suspense>
  )

  if (item.isBuiltin) {
    return content
  }

  return (
    <PluginBoundary key={instanceId} pluginId={item.pluginId}>
      {content}
    </PluginBoundary>
  )
}

/**
 * Reusable multi-panel dock container supporting:
 * - `tabs`: Keep-Alive tabbed panels (preserves scroll/drafts when switching)
 * - `split`: Resizable vertical/horizontal multi-pane split (up to `maxPanes`)
 * - `stack`: Collapsible VS Code-style accordion stack
 */
export function DockContainer({
  zone,
  orientation = 'vertical',
  mode,
  catalog,
  panes,
  activeInstanceId,
  maxPanes = 3,
  headerExtraActions,
  onSelectInstance,
  onOpenPage,
  onCloseInstance,
  onToggleCollapsed,
  onReorder,
  onReplacePage,
  onModeChange,
  onMoveView,
  onPopoutView,
}: DockContainerProps) {
  const { t } = useTranslation()
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!onMoveView) return
    if (event.dataTransfer.types.includes(DOCK_VIEW_DND_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (!isDragOver) setIsDragOver(true)
    }
  }

  const handleDragLeave = () => {
    if (isDragOver) setIsDragOver(false)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    setIsDragOver(false)
    if (!onMoveView) return
    const raw = event.dataTransfer.getData(DOCK_VIEW_DND_MIME)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as { pageKey?: string; fromZone?: string }
      if (parsed.pageKey && parsed.fromZone !== zone) {
        event.preventDefault()
        onMoveView(parsed.pageKey, zone)
      }
    } catch {
      // Ignore invalid drag payload
    }
  }

  const startDragView = (
    event: React.DragEvent<HTMLElement>,
    pageKey: string
  ) => {
    event.dataTransfer.setData(
      DOCK_VIEW_DND_MIME,
      JSON.stringify({ pageKey, fromZone: zone })
    )
    event.dataTransfer.effectAllowed = 'move'
  }

  const catalogByKey = new Map(catalog.map(item => [item.key, item]))

  const resolveTitle = (item: DockCatalogItem): string =>
    item.isBuiltin && item.titleKey
      ? t(item.titleKey)
      : resolvePluginText(t, item.pluginId, item.titleKey, item.title)

  const resolvedPanes = panes
    .map(pane => {
      const item = catalogByKey.get(pane.pageKey)
      return item ? { pane, item } : null
    })
    .filter(
      (
        entry
      ): entry is { pane: RightDockPaneInstance; item: DockCatalogItem } =>
        entry !== null
    )

  if (resolvedPanes.length === 0) {
    return null
  }

  // Count occurrences per pageKey to label duplicated instances (#1, #2)
  const keyCounts = new Map<string, number>()
  for (const { pane } of resolvedPanes) {
    keyCounts.set(pane.pageKey, (keyCounts.get(pane.pageKey) ?? 0) + 1)
  }
  const keyCursor = new Map<string, number>()
  const labeledPanes = resolvedPanes.map(entry => {
    const total = keyCounts.get(entry.pane.pageKey) ?? 1
    const index = (keyCursor.get(entry.pane.pageKey) ?? 0) + 1
    keyCursor.set(entry.pane.pageKey, index)
    const baseTitle = resolveTitle(entry.item)
    return {
      ...entry,
      displayTitle: total > 1 ? `${baseTitle} #${index}` : baseTitle,
    }
  })

  const activeEntry =
    labeledPanes.find(e => e.pane.instanceId === activeInstanceId) ??
    labeledPanes[0]

  const renderAddPopover = (triggerTitle: string, preferSplit: boolean) => (
    <Popover open={addMenuOpen} onOpenChange={setAddMenuOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={triggerTitle}
          aria-label={triggerTitle}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1.5 space-y-1">
        <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('dock.addPane')}
        </div>
        {catalog.map(item => {
          const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
          const alreadyOpen = resolvedPanes.some(
            e => e.pane.pageKey === item.key
          )
          const canDuplicate = item.allowMultiple && alreadyOpen
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onOpenPage(item.key, {
                  split: preferSplit,
                  duplicate: canDuplicate,
                })
                setAddMenuOpen(false)
              }}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs text-foreground transition-colors hover:bg-accent"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="truncate">{resolveTitle(item)}</span>
              </span>
              {canDuplicate && (
                <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] text-brand">
                  +1
                </span>
              )}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )

  // ================= MODE 1: TABS / DRAWER (Keep-Alive) =================
  if (mode === 'tabs' || mode === 'drawer') {
    const activeId = activeEntry?.pane.instanceId ?? ''
    return (
      <div
        data-dock-zone={zone}
        data-dock-mode="tabs"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          isDragOver && 'ring-2 ring-inset ring-brand/60'
        )}
      >
        <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-border/60 px-1.5">
          <div
            role="tablist"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            {labeledPanes.map(({ pane, item, displayTitle }) => {
              const isActive = pane.instanceId === activeId
              const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
              return (
                <div
                  key={pane.instanceId}
                  draggable={Boolean(onMoveView)}
                  onDragStart={e => startDragView(e, pane.pageKey)}
                  className={cn(
                    'group flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors',
                    isActive
                      ? 'bg-brand-soft font-medium text-brand'
                      : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectInstance(pane.instanceId)}
                    className="flex items-center gap-1.5"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-28 truncate">{displayTitle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseInstance(pane.instanceId)}
                    title={t('dock.closePane')}
                    aria-label={`${t('dock.closePane')} ${displayTitle}`}
                    className="rounded p-0.5 opacity-60 transition-opacity hover:bg-foreground/10 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {activeEntry?.item.allowMultiple &&
              resolvedPanes.length < maxPanes && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPage(activeEntry.item.key, {
                      split: true,
                      duplicate: true,
                    })
                  }
                  title={t('dock.duplicatePane')}
                  aria-label={t('dock.duplicatePane')}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                </button>
              )}
            {activeEntry && onPopoutView && (
              <button
                type="button"
                onClick={() => onPopoutView(activeEntry.pane.pageKey)}
                title={t('dock.popoutPane')}
                aria-label={t('dock.popoutPane')}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" />
              </button>
            )}
            {activeEntry && onMoveView && (
              <MoveViewButton
                currentZone={zone}
                pageKey={activeEntry.pane.pageKey}
                onMoveView={onMoveView}
              />
            )}
            <button
              type="button"
              onClick={() => onModeChange('split')}
              title={t('dock.mode.split')}
              aria-label={t('dock.mode.split')}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <Rows2 className="h-3.5 w-3.5" />
            </button>
            {renderAddPopover(t('dock.addPane'), false)}
            {headerExtraActions}
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {labeledPanes.map(({ pane, item }) => {
            const isActive = pane.instanceId === activeId
            if (!isActive && !item.keepAlive) {
              return null
            }
            return (
              <div
                key={pane.instanceId}
                data-pane-instance={pane.instanceId}
                aria-hidden={!isActive}
                className={cn(
                  'flex min-h-0 flex-1 flex-col overflow-hidden',
                  !isActive && 'hidden'
                )}
              >
                <PaneBody item={item} instanceId={pane.instanceId} />
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // ================= MODE 2: SPLIT / COLUMNS (Resizable Multi-Pane) =================
  if (mode === 'split' || mode === 'columns') {
    const defaultSize = Math.floor(100 / labeledPanes.length)
    const splitDirection = mode === 'columns' ? 'horizontal' : orientation
    return (
      <div
        data-dock-zone={zone}
        data-dock-mode={mode}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          isDragOver && 'ring-2 ring-inset ring-brand/60'
        )}
      >
        <ResizablePanelGroup
          direction={splitDirection}
          autoSaveId={`dock-${zone}-${mode}-${labeledPanes.length}`}
        >
          {labeledPanes.map(({ pane, item, displayTitle }, index) => {
            const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
            const isActive = pane.instanceId === activeEntry?.pane.instanceId
            return (
              <Fragment key={pane.instanceId}>
                {index > 0 && (
                  <ResizableHandle
                    withHandle
                    className="bg-border/60 transition-colors hover:bg-brand/40"
                  />
                )}
                <ResizablePanel defaultSize={defaultSize} minSize={18}>
                  <div
                    data-pane-instance={pane.instanceId}
                    onMouseDown={() => onSelectInstance(pane.instanceId)}
                    className="flex h-full min-h-0 flex-col overflow-hidden"
                  >
                    <div
                      draggable={Boolean(onMoveView)}
                      onDragStart={e => startDragView(e, pane.pageKey)}
                      className={cn(
                        'flex h-8 shrink-0 items-center justify-between gap-1 border-b border-border/60 px-2 text-[11px]',
                        isActive ? 'bg-brand-soft/30' : 'bg-shell/50'
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                        <select
                          aria-label={t('dock.switchPane')}
                          value={item.key}
                          onChange={e =>
                            onReplacePage(pane.instanceId, e.target.value)
                          }
                          className="max-w-36 truncate rounded bg-transparent font-medium text-foreground outline-none hover:bg-foreground/6"
                        >
                          {catalog.map(opt => (
                            <option
                              key={opt.key}
                              value={opt.key}
                              className="bg-popover text-popover-foreground"
                            >
                              {resolveTitle(opt)}
                            </option>
                          ))}
                        </select>
                        {displayTitle.includes('#') && (
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            {displayTitle.slice(displayTitle.lastIndexOf('#'))}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        {item.allowMultiple &&
                          resolvedPanes.length < maxPanes && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPage(item.key, {
                                  split: true,
                                  duplicate: true,
                                })
                              }
                              title={t('dock.duplicatePane')}
                              aria-label={t('dock.duplicatePane')}
                              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                            >
                              <CopyPlus className="h-3 w-3" />
                            </button>
                          )}
                        {index === 0 &&
                          resolvedPanes.length < maxPanes &&
                          renderAddPopover(t('dock.splitAddPane'), true)}
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => onReorder(pane.instanceId, 'up')}
                            title={t('dock.moveUp')}
                            aria-label={t('dock.moveUp')}
                            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                        )}
                        {index < labeledPanes.length - 1 && (
                          <button
                            type="button"
                            onClick={() => onReorder(pane.instanceId, 'down')}
                            title={t('dock.moveDown')}
                            aria-label={t('dock.moveDown')}
                            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        )}
                        {onPopoutView && (
                          <button
                            type="button"
                            onClick={() => onPopoutView(pane.pageKey)}
                            title={t('dock.popoutPane')}
                            aria-label={t('dock.popoutPane')}
                            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                          >
                            <PictureInPicture2 className="h-3 w-3" />
                          </button>
                        )}
                        {onMoveView && (
                          <MoveViewButton
                            currentZone={zone}
                            pageKey={pane.pageKey}
                            onMoveView={onMoveView}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onCloseInstance(pane.instanceId)}
                          title={t('dock.closePane')}
                          aria-label={`${t('dock.closePane')} ${displayTitle}`}
                          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        {index === labeledPanes.length - 1 &&
                          headerExtraActions}
                      </div>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                      <PaneBody item={item} instanceId={pane.instanceId} />
                    </div>
                  </div>
                </ResizablePanel>
              </Fragment>
            )
          })}
        </ResizablePanelGroup>
      </div>
    )
  }

  // ================= MODE 3: STACK (Collapsible Accordion) =================
  return (
    <div
      data-dock-zone={zone}
      data-dock-mode="stack"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'flex min-h-0 flex-1 flex-col overflow-y-auto divide-y divide-border/60',
        isDragOver && 'ring-2 ring-inset ring-brand/60'
      )}
    >
      <div className="flex h-8 shrink-0 items-center justify-between px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        <span>{t('dock.mode.stack')}</span>
        {resolvedPanes.length < maxPanes &&
          renderAddPopover(t('dock.addPane'), false)}
      </div>

      {labeledPanes.map(({ pane, item, displayTitle }) => {
        const Icon = item.icon ?? (item.isBuiltin ? Layers : Puzzle)
        const collapsed = Boolean(pane.collapsed)
        return (
          <section
            key={pane.instanceId}
            data-pane-instance={pane.instanceId}
            className={cn(
              'flex flex-col',
              !collapsed && 'min-h-[220px] flex-1'
            )}
          >
            <div className="flex h-8 shrink-0 items-center justify-between gap-1 bg-shell/40 px-2">
              <button
                type="button"
                onClick={() => onToggleCollapsed?.(pane.instanceId)}
                aria-expanded={!collapsed}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-start text-xs font-medium text-foreground"
              >
                {collapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
                <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="truncate">{displayTitle}</span>
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                {onPopoutView && (
                  <button
                    type="button"
                    onClick={() => onPopoutView(pane.pageKey)}
                    title={t('dock.popoutPane')}
                    aria-label={t('dock.popoutPane')}
                    className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                  >
                    <PictureInPicture2 className="h-3 w-3" />
                  </button>
                )}
                {onMoveView && (
                  <MoveViewButton
                    currentZone={zone}
                    pageKey={pane.pageKey}
                    onMoveView={onMoveView}
                  />
                )}
                {item.allowMultiple && resolvedPanes.length < maxPanes && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPage(item.key, { split: false, duplicate: true })
                    }
                    title={t('dock.duplicatePane')}
                    aria-label={t('dock.duplicatePane')}
                    className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                  >
                    <CopyPlus className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCloseInstance(pane.instanceId)}
                  title={t('dock.closePane')}
                  aria-label={`${t('dock.closePane')} ${displayTitle}`}
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            {!collapsed && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <PaneBody item={item} instanceId={pane.instanceId} />
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
