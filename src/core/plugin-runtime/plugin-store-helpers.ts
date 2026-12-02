import type {
  PageContribution,
  PluginPageTarget,
  SlotContribution,
  SlotName,
} from '@/core/plugin-api'
import type { PluginState } from './plugin-store-types'

export const SLOT_NAMES: readonly SlotName[] = [
  'titlebar-left',
  'titlebar-right',
  'left-sidebar',
  'right-sidebar',
  'bottom-panel',
  'main-content',
  'statusbar-left',
  'statusbar-right',
  'overlays',
] as const

export function createEmptySlots(): Record<SlotName, SlotContribution[]> {
  return {
    'titlebar-left': [],
    'titlebar-right': [],
    'left-sidebar': [],
    'right-sidebar': [],
    'bottom-panel': [],
    'main-content': [],
    'statusbar-left': [],
    'statusbar-right': [],
    overlays: [],
  }
}

export function createEmptyPages(): Record<
  PluginPageTarget,
  PageContribution[]
> {
  return {
    'main-content': [],
    'right-sidebar': [],
    'bottom-panel': [],
  }
}

export function upsertOrderedItem<T>(
  list: readonly T[],
  item: T,
  getKey: (entry: T) => string,
  compare: (a: T, b: T) => number
): T[] {
  const key = getKey(item)
  return [...list.filter(existing => getKey(existing) !== key), item].sort(
    compare
  )
}

export function omitRecordKey<T>(
  record: Record<string, T>,
  targetKey: string
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).filter(([id]) => id !== targetKey)
  )
}

export function stripPluginContributions(
  state: PluginState,
  pluginId: string
): Pick<
  PluginState,
  | 'slots'
  | 'preferencePanes'
  | 'shortcuts'
  | 'activityItems'
  | 'menuItems'
  | 'pages'
  | 'activePageKeys'
  | 'windows'
  | 'statusBarMenuItems'
> {
  const nextSlots = { ...state.slots }
  for (const slotName of SLOT_NAMES) {
    nextSlots[slotName] = nextSlots[slotName].filter(
      item => item.pluginId !== pluginId
    )
  }

  const nextMainPages = state.pages['main-content'].filter(
    page => page.pluginId !== pluginId
  )
  const nextRightPages = state.pages['right-sidebar'].filter(
    page => page.pluginId !== pluginId
  )
  const nextBottomPages = state.pages['bottom-panel'].filter(
    page => page.pluginId !== pluginId
  )

  const resolveActiveKey = (
    target: PluginPageTarget,
    remaining: PageContribution[]
  ): string | null => {
    const current = state.activePageKeys[target]
    if (!current) return remaining[0]?.key ?? null
    return remaining.some(page => page.key === current)
      ? current
      : (remaining[0]?.key ?? null)
  }

  return {
    slots: nextSlots,
    preferencePanes: state.preferencePanes.filter(
      pane => pane.pluginId !== pluginId
    ),
    shortcuts: state.shortcuts.filter(
      shortcut => shortcut.pluginId !== pluginId
    ),
    activityItems: state.activityItems.filter(
      item => item.pluginId !== pluginId
    ),
    menuItems: state.menuItems.filter(item => item.pluginId !== pluginId),
    pages: {
      'main-content': nextMainPages,
      'right-sidebar': nextRightPages,
      'bottom-panel': nextBottomPages,
    },
    activePageKeys: {
      'main-content': resolveActiveKey('main-content', nextMainPages),
      'right-sidebar': resolveActiveKey('right-sidebar', nextRightPages),
      'bottom-panel': resolveActiveKey('bottom-panel', nextBottomPages),
    },
    windows: state.windows.filter(item => item.pluginId !== pluginId),
    statusBarMenuItems: state.statusBarMenuItems.filter(
      item => item.pluginId !== pluginId
    ),
  }
}
