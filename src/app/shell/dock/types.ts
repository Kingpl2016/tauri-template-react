import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type {
  DockZone,
  PluginReactComponent,
  RightDockMode,
} from '@/core/plugin-api'
import type { RightDockPaneInstance } from '@/core/store/ui-store'

export const DOCK_VIEW_DND_MIME = 'application/x-app-dock-view'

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

export interface LabeledDockPane {
  pane: RightDockPaneInstance
  item: DockCatalogItem
  displayTitle: string
}

export interface DockBaseViewProps {
  zone: DockZone
  labeledPanes: readonly LabeledDockPane[]
  catalog: readonly DockCatalogItem[]
  openPageKeys: ReadonlySet<string>
  maxPanes: number
  isDragOver: boolean
  dropProps: React.HTMLAttributes<HTMLDivElement>
  resolveTitle: (item: DockCatalogItem) => string
  onOpenPage: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => void
  onCloseInstance: (instanceId: string) => void
  onMoveView?: (pageKey: string, targetZone: DockZone) => void
  onPopoutView?: (pageKey: string) => void
}

export interface DockContainerProps {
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
