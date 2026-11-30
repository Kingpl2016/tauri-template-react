import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import type { RightDockPaneInstance } from '@/core/store/ui-store'
import { DockSplitView } from './dock/DockSplitView'
import { DockStackView } from './dock/DockStackView'
import { DockTabsView } from './dock/DockTabsView'
import type {
  DockCatalogItem,
  DockContainerProps,
  LabeledDockPane,
} from './dock/types'
import { useDockDropZone } from './dock/useDockDragDrop'

export type { DockCatalogItem }

/**
 * Reusable multi-panel dock container supporting:
 * - `tabs`: Keep-Alive tabbed panels (preserves scroll/drafts when switching)
 * - `split` / `columns`: Resizable vertical/horizontal multi-pane split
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
  const { isDragOver, dropProps, startDragView } = useDockDropZone(
    zone,
    onMoveView
  )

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

  const keyCounts = new Map<string, number>()
  for (const { pane } of resolvedPanes) {
    keyCounts.set(pane.pageKey, (keyCounts.get(pane.pageKey) ?? 0) + 1)
  }
  const keyCursor = new Map<string, number>()
  const labeledPanes: LabeledDockPane[] = resolvedPanes.map(entry => {
    const total = keyCounts.get(entry.pane.pageKey) ?? 1
    const index = (keyCursor.get(entry.pane.pageKey) ?? 0) + 1
    keyCursor.set(entry.pane.pageKey, index)
    const baseTitle = resolveTitle(entry.item)
    return {
      ...entry,
      displayTitle: total > 1 ? `${baseTitle} #${index}` : baseTitle,
    }
  })

  const openPageKeys = new Set(resolvedPanes.map(e => e.pane.pageKey))
  const activeEntry =
    labeledPanes.find(e => e.pane.instanceId === activeInstanceId) ??
    labeledPanes[0]

  const baseProps = {
    zone,
    labeledPanes,
    catalog,
    openPageKeys,
    maxPanes,
    isDragOver,
    dropProps,
    resolveTitle,
    onOpenPage,
    onCloseInstance,
    onMoveView,
    onPopoutView,
  }

  if (mode === 'tabs' || mode === 'drawer') {
    return (
      <DockTabsView
        {...baseProps}
        activeEntry={activeEntry}
        headerExtraActions={headerExtraActions}
        startDragView={startDragView}
        onSelectInstance={onSelectInstance}
        onModeChange={onModeChange}
      />
    )
  }

  if (mode === 'split' || mode === 'columns') {
    return (
      <DockSplitView
        {...baseProps}
        mode={mode}
        orientation={orientation}
        activeEntry={activeEntry}
        headerExtraActions={headerExtraActions}
        startDragView={startDragView}
        onSelectInstance={onSelectInstance}
        onReorder={onReorder}
        onReplacePage={onReplacePage}
      />
    )
  }

  return <DockStackView {...baseProps} onToggleCollapsed={onToggleCollapsed} />
}
