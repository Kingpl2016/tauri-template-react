import type { TFunction } from 'i18next'
import type { LucideIcon } from 'lucide-react'
import {
  FolderKanban,
  Home,
  Layers,
  LayoutGrid,
  Palette,
  Puzzle,
  SlidersHorizontal,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MenuContribution, PluginReactComponent } from '@/core/plugin-api'
import { resolveManifestText, resolvePluginText } from '@/core/i18n'
import {
  openPluginWindow,
  togglePluginWindow,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'

export interface LeftNavItem {
  id: string
  label: string
  icon: LucideIcon
  active?: boolean
  badge?: string | number
  tag?: string
  pluginId?: string
  sidebarComponent?: PluginReactComponent
  children?: LeftNavItem[]
  onSelect: () => void
}

export interface LeftNavGroup {
  id: string
  label: string
  icon: LucideIcon
  badge?: string | number
  defaultExpanded?: boolean
  items: LeftNavItem[]
}

/**
 * Shared target opener for a plugin record: prefers main page, then right sidebar, else plugins settings.
 */
export function openPluginTarget(pluginId: string): void {
  const { pages, windows } = usePluginStore.getState()
  const mainTarget = pages['main-content'].find(p => p.pluginId === pluginId)
  if (mainTarget) {
    usePluginStore.getState().setActivePageKey('main-content', mainTarget.key)
    return
  }
  const rightTarget = pages['right-sidebar'].find(p => p.pluginId === pluginId)
  if (rightTarget) {
    usePluginStore.getState().setActivePageKey('right-sidebar', rightTarget.key)
    useUIStore.getState().openRightPane(rightTarget.key)
    return
  }
  const windowTarget = windows.find(w => w.pluginId === pluginId)
  if (windowTarget) {
    openPluginWindow(windowTarget.key)
    return
  }
  useUIStore.getState().openPreferences('plugins')
}

function buildNestedMenuItems(
  contributions: readonly MenuContribution[],
  t: TFunction
): LeftNavItem[] {
  const byId = new Map<string, LeftNavItem>()
  const roots: LeftNavItem[] = []

  for (const item of contributions) {
    byId.set(`${item.pluginId}:${item.id}`, {
      id: item.key,
      label: resolvePluginText(t, item.pluginId, item.labelKey, item.label),
      icon: item.icon ?? FolderKanban,
      badge: item.badge,
      pluginId: item.pluginId,
      children: [],
      onSelect: item.onActivate,
    })
  }

  for (const item of contributions) {
    const node = byId.get(`${item.pluginId}:${item.id}`)
    if (!node) continue
    const parent = item.parentId
      ? byId.get(`${item.pluginId}:${item.parentId}`)
      : undefined
    if (parent && parent !== node) {
      parent.children = parent.children ?? []
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }

  return roots
}

/**
 * Aggregates built-in workspace actions, registered pages, installed plugins,
 * plugin activities, and plugin multi-level menu contributions into a unified grouped tree.
 */
export function useLeftNavGroups(): LeftNavGroup[] {
  const { t, i18n } = useTranslation()
  const records = usePluginStore(state => state.records)
  const mainPages = usePluginStore(state => state.pages['main-content'])
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const bottomPages = usePluginStore(state => state.pages['bottom-panel'])
  const pluginWindows = usePluginStore(state => state.windows)
  const floatingWindows = useUIStore(state => state.floatingWindows)
  const activeMainKey = usePluginStore(
    state => state.activePageKeys['main-content']
  )
  const activeRightKey = usePluginStore(
    state => state.activePageKeys['right-sidebar']
  )
  const activeBottomKey = usePluginStore(
    state => state.activePageKeys['bottom-panel']
  )
  const activityItems = usePluginStore(state => state.activityItems)
  const menuItems = usePluginStore(state => state.menuItems)
  const activitySection = useUIStore(state => state.activitySection)
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const bottomPanelVisible = useUIStore(state => state.bottomPanelVisible)

  const pluginList = Object.values(records)

  const workspaceGroup: LeftNavGroup = {
    id: 'workspace',
    label: t('sidebar.workspaceSection'),
    icon: LayoutGrid,
    defaultExpanded: true,
    items: [
      {
        id: 'workspace:launchpad',
        label: t('sidebar.launchpadItem'),
        icon: Home,
        active: activitySection === 'workspace',
        onSelect: () => useUIStore.getState().setActivitySection('workspace'),
      },
      {
        id: 'workspace:appearance',
        label: t('sidebar.appearanceShortcut'),
        icon: Palette,
        onSelect: () => useUIStore.getState().openPreferences('appearance'),
      },
    ],
  }

  const pageItems: LeftNavItem[] = [
    ...mainPages.map(page => ({
      id: `page:main:${page.key}`,
      label: resolvePluginText(t, page.pluginId, page.titleKey, page.title),
      icon: page.icon ?? Puzzle,
      active: page.key === activeMainKey,
      onSelect: () =>
        usePluginStore.getState().setActivePageKey('main-content', page.key),
    })),
    ...rightPages.map(page => ({
      id: `page:right:${page.key}`,
      label: resolvePluginText(t, page.pluginId, page.titleKey, page.title),
      icon: page.icon ?? Puzzle,
      active: rightSidebarVisible && page.key === activeRightKey,
      tag: 'R',
      onSelect: () => {
        usePluginStore.getState().setActivePageKey('right-sidebar', page.key)
        useUIStore.getState().openRightPane(page.key)
      },
    })),
    ...bottomPages.map(page => ({
      id: `page:bottom:${page.key}`,
      label: resolvePluginText(t, page.pluginId, page.titleKey, page.title),
      icon: page.icon ?? Puzzle,
      active: bottomPanelVisible && page.key === activeBottomKey,
      tag: 'B',
      onSelect: () => {
        usePluginStore.getState().setActivePageKey('bottom-panel', page.key)
        useUIStore.getState().openBottomPane(page.key)
      },
    })),
    ...pluginWindows.map(win => ({
      id: `window:${win.key}`,
      label: resolvePluginText(t, win.pluginId, win.titleKey, win.title),
      icon: win.icon ?? Puzzle,
      active: floatingWindows.some(item => item.key === win.key),
      tag: 'W',
      onSelect: () => togglePluginWindow(win.key),
    })),
  ]

  const pagesGroup: LeftNavGroup = {
    id: 'pages',
    label: t('sidebar.pagesSection'),
    icon: Layers,
    badge: pageItems.length > 0 ? pageItems.length : undefined,
    defaultExpanded: true,
    items: pageItems,
  }

  const pluginsGroup: LeftNavGroup = {
    id: 'plugins',
    label: t('rail.plugins'),
    icon: Puzzle,
    badge: pluginList.length > 0 ? pluginList.length : undefined,
    defaultExpanded: false,
    items: [
      ...pluginList.map(record => ({
        id: `plugin:${record.manifest.id}`,
        label: resolveManifestText(
          record.manifest.nameI18n,
          record.manifest.name,
          i18n.language
        ),
        icon: Puzzle,
        tag: record.status,
        onSelect: () => openPluginTarget(record.manifest.id),
      })),
      {
        id: 'plugins:manage',
        label: t('sidebar.managePlugins'),
        icon: SlidersHorizontal,
        onSelect: () => useUIStore.getState().openPreferences('plugins'),
      },
    ],
  }

  const groups: LeftNavGroup[] = [workspaceGroup, pagesGroup, pluginsGroup]

  if (activityItems.length > 0) {
    groups.push({
      id: 'activities',
      label: t('sidebar.extensionsNavSection'),
      icon: FolderKanban,
      badge: activityItems.length,
      defaultExpanded: true,
      items: activityItems.map(item => ({
        id: `activity:${item.key}`,
        label: resolvePluginText(t, item.pluginId, item.labelKey, item.label),
        icon: item.icon ?? Puzzle,
        badge: item.badge,
        active: activitySection === `plugin:${item.key}`,
        pluginId: item.pluginId,
        sidebarComponent: item.sidebarComponent,
        onSelect: item.onActivate,
      })),
    })
  }

  if (menuItems.length > 0) {
    const groupedMap = new Map<string, MenuContribution[]>()
    for (const item of menuItems) {
      const groupId = `${item.pluginId}:${item.groupKey ?? item.group}`
      const list = groupedMap.get(groupId) ?? []
      list.push(item)
      groupedMap.set(groupId, list)
    }
    for (const [groupId, items] of groupedMap) {
      const first = items[0]
      if (!first) continue
      const label = resolvePluginText(
        t,
        first.pluginId,
        first.groupKey,
        first.group
      )
      groups.push({
        id: `menu:${groupId}`,
        label,
        icon: first.icon ?? FolderKanban,
        badge: items.length,
        defaultExpanded: true,
        items: buildNestedMenuItems(items, t),
      })
    }
  }

  return groups
}
