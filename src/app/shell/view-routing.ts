import { Terminal } from 'lucide-react'
import type { DockZone, PageContribution } from '@/core/plugin-api'
import { usePluginStore } from '@/core/plugin-runtime'
import { BUILTIN_OUTPUT_PAGE_KEY, useUIStore } from '@/core/store/ui-store'
import { BuiltinOutputPane } from './BuiltinOutputPane'
import type { DockCatalogItem } from './DockContainer'

export interface RoutedDockItem extends DockCatalogItem {
  defaultZone: DockZone
  currentZone: DockZone
}

function pageToDockItem(
  page: PageContribution,
  defaultZone: DockZone,
  viewLocations: Record<string, DockZone>
): RoutedDockItem {
  return {
    key: page.key,
    pluginId: page.pluginId,
    title: page.title,
    titleKey: page.titleKey,
    icon: page.icon,
    component: page.component,
    keepAlive: page.keepAlive,
    allowMultiple: page.allowMultiple,
    defaultZone,
    currentZone: viewLocations[page.key] ?? defaultZone,
  }
}

export function buildAllDockItems(
  rightPages: readonly PageContribution[],
  bottomPages: readonly PageContribution[],
  viewLocations: Record<string, DockZone>
): RoutedDockItem[] {
  const items: RoutedDockItem[] = [
    ...rightPages.map(page =>
      pageToDockItem(page, 'right-sidebar', viewLocations)
    ),
    ...bottomPages.map(page =>
      pageToDockItem(page, 'bottom-panel', viewLocations)
    ),
    {
      key: BUILTIN_OUTPUT_PAGE_KEY,
      pluginId: 'builtin',
      title: 'Output',
      titleKey: 'bottomPanel.outputTitle',
      icon: Terminal,
      component: BuiltinOutputPane,
      keepAlive: true,
      allowMultiple: false,
      isBuiltin: true,
      defaultZone: 'bottom-panel',
      currentZone: viewLocations[BUILTIN_OUTPUT_PAGE_KEY] ?? 'bottom-panel',
    },
  ]
  return items
}

export function useZoneCatalog(zone: DockZone): RoutedDockItem[] {
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const bottomPages = usePluginStore(state => state.pages['bottom-panel'])
  const viewLocations = useUIStore(state => state.viewLocations)

  return buildAllDockItems(rightPages, bottomPages, viewLocations).filter(
    item => item.currentZone === zone
  )
}
