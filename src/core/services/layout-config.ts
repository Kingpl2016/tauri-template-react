import type {
  ActivityBarPosition,
  BottomPanelAlignment,
  BottomPanelMode,
  DockZone,
  LeftNavMode,
  PrimarySideBarPosition,
  RightDockMode,
  SavedLayoutPreset,
  WorkbenchLayoutSnapshot,
} from '@/core/plugin-api'
import { DEFAULT_WORKBENCH_LAYOUT } from '@/core/layout/layout-presets'
import { commands } from '@/core/tauri/tauri-bindings'
import { logger } from '@/core/tauri/logger'

export const WORKBENCH_LAYOUT_STORAGE_KEY = 'app.workbenchLayout.v1'
const PORTABLE_CONFIG_NAME = 'layout'

export interface PersistedDockPane {
  instanceId: string
  pageKey: string
  collapsed?: boolean
}

export interface PersistedWorkbenchLayout {
  version: 1
  activePresetId: string
  layout: WorkbenchLayoutSnapshot
  rightDockPanes: PersistedDockPane[]
  bottomPanelPanes: PersistedDockPane[]
  viewLocations: Record<string, DockZone>
  customPresets: SavedLayoutPreset[]
}

const VALID_DOCK_ZONES = new Set<DockZone>([
  'left-sidebar',
  'right-sidebar',
  'bottom-panel',
])
const VALID_LEFT_NAV_MODES = new Set<LeftNavMode>(['dual', 'tree', 'compact'])
const VALID_ACTIVITY_POS = new Set<ActivityBarPosition>([
  'side',
  'top',
  'hidden',
])
const VALID_PRIMARY_POS = new Set<PrimarySideBarPosition>(['left', 'right'])
const VALID_BOTTOM_ALIGN = new Set<BottomPanelAlignment>([
  'center',
  'justify',
  'left',
  'right',
])
const VALID_BOTTOM_MODE = new Set<BottomPanelMode>(['tabs', 'split'])
const VALID_RIGHT_MODE = new Set<RightDockMode>([
  'tabs',
  'split',
  'columns',
  'stack',
  'drawer',
])

function normalizeLayoutSnapshot(raw: unknown): WorkbenchLayoutSnapshot {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_WORKBENCH_LAYOUT }
  }
  const obj = raw as Record<string, unknown>
  return {
    leftSidebarVisible:
      typeof obj.leftSidebarVisible === 'boolean'
        ? obj.leftSidebarVisible
        : DEFAULT_WORKBENCH_LAYOUT.leftSidebarVisible,
    leftNavMode: VALID_LEFT_NAV_MODES.has(obj.leftNavMode as LeftNavMode)
      ? (obj.leftNavMode as LeftNavMode)
      : DEFAULT_WORKBENCH_LAYOUT.leftNavMode,
    rightSidebarVisible:
      typeof obj.rightSidebarVisible === 'boolean'
        ? obj.rightSidebarVisible
        : DEFAULT_WORKBENCH_LAYOUT.rightSidebarVisible,
    rightDockMode: VALID_RIGHT_MODE.has(obj.rightDockMode as RightDockMode)
      ? (obj.rightDockMode as RightDockMode)
      : DEFAULT_WORKBENCH_LAYOUT.rightDockMode,
    bottomPanelVisible:
      typeof obj.bottomPanelVisible === 'boolean'
        ? obj.bottomPanelVisible
        : DEFAULT_WORKBENCH_LAYOUT.bottomPanelVisible,
    bottomPanelAlignment: VALID_BOTTOM_ALIGN.has(
      obj.bottomPanelAlignment as BottomPanelAlignment
    )
      ? (obj.bottomPanelAlignment as BottomPanelAlignment)
      : DEFAULT_WORKBENCH_LAYOUT.bottomPanelAlignment,
    bottomPanelMode: VALID_BOTTOM_MODE.has(
      obj.bottomPanelMode as BottomPanelMode
    )
      ? (obj.bottomPanelMode as BottomPanelMode)
      : DEFAULT_WORKBENCH_LAYOUT.bottomPanelMode,
    activityBarPosition: VALID_ACTIVITY_POS.has(
      obj.activityBarPosition as ActivityBarPosition
    )
      ? (obj.activityBarPosition as ActivityBarPosition)
      : DEFAULT_WORKBENCH_LAYOUT.activityBarPosition,
    primarySideBarPosition: VALID_PRIMARY_POS.has(
      obj.primarySideBarPosition as PrimarySideBarPosition
    )
      ? (obj.primarySideBarPosition as PrimarySideBarPosition)
      : DEFAULT_WORKBENCH_LAYOUT.primarySideBarPosition,
    statusBarVisible:
      typeof obj.statusBarVisible === 'boolean'
        ? obj.statusBarVisible
        : DEFAULT_WORKBENCH_LAYOUT.statusBarVisible,
    commandCenterVisible:
      typeof obj.commandCenterVisible === 'boolean'
        ? obj.commandCenterVisible
        : DEFAULT_WORKBENCH_LAYOUT.commandCenterVisible,
    canvasStyle: obj.canvasStyle === 'flush' ? 'flush' : 'floating',
  }
}

function normalizePanes(raw: unknown, limit: number): PersistedDockPane[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is PersistedDockPane =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as PersistedDockPane).instanceId === 'string' &&
        typeof (item as PersistedDockPane).pageKey === 'string'
    )
    .slice(0, limit)
    .map(item => ({
      instanceId: item.instanceId,
      pageKey: item.pageKey,
      collapsed: Boolean(item.collapsed),
    }))
}

function normalizeViewLocations(raw: unknown): Record<string, DockZone> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, DockZone> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_DOCK_ZONES.has(val as DockZone)) {
      result[key] = val as DockZone
    }
  }
  return result
}

function normalizeCustomPresets(raw: unknown): SavedLayoutPreset[] {
  if (!Array.isArray(raw)) return []
  const presets: SavedLayoutPreset[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    if (typeof obj.id !== 'string' || typeof obj.name !== 'string') continue
    const trimmed = obj.name.trim()
    if (!trimmed) continue
    presets.push({
      id: obj.id,
      name: trimmed.slice(0, 40),
      builtin: false,
      layout: normalizeLayoutSnapshot(obj.layout),
    })
  }
  return presets.slice(0, 20)
}

export function normalizePersistedWorkbenchLayout(
  raw: unknown
): PersistedWorkbenchLayout | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  return {
    version: 1,
    activePresetId:
      typeof obj.activePresetId === 'string' ? obj.activePresetId : 'studio',
    layout: normalizeLayoutSnapshot(obj.layout),
    rightDockPanes: normalizePanes(obj.rightDockPanes, 4),
    bottomPanelPanes: normalizePanes(obj.bottomPanelPanes, 3),
    viewLocations: normalizeViewLocations(obj.viewLocations),
    customPresets: normalizeCustomPresets(obj.customPresets),
  }
}

export function readCachedWorkbenchLayout(): PersistedWorkbenchLayout | null {
  try {
    const raw = window.localStorage.getItem(WORKBENCH_LAYOUT_STORAGE_KEY)
    if (!raw) return null
    return normalizePersistedWorkbenchLayout(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

let writeTimer: ReturnType<typeof setTimeout> | null = null

export function persistWorkbenchLayout(
  payload: PersistedWorkbenchLayout
): void {
  try {
    window.localStorage.setItem(
      WORKBENCH_LAYOUT_STORAGE_KEY,
      JSON.stringify(payload)
    )
  } catch {
    // Ignore storage errors in restricted environments
  }

  if (writeTimer !== null) {
    clearTimeout(writeTimer)
  }
  writeTimer = setTimeout(() => {
    writeTimer = null
    void commands
      .writeConfigFile(PORTABLE_CONFIG_NAME, payload as never)
      .catch(error => {
        logger.debug('Skipped writing portable layout.json', { error })
      })
  }, 300)
}

export async function loadPortableWorkbenchLayout(): Promise<PersistedWorkbenchLayout | null> {
  try {
    const raw = await commands.readConfigFile(PORTABLE_CONFIG_NAME)
    if (!raw) return null
    const normalized = normalizePersistedWorkbenchLayout(raw)
    if (normalized) {
      try {
        window.localStorage.setItem(
          WORKBENCH_LAYOUT_STORAGE_KEY,
          JSON.stringify(normalized)
        )
      } catch {
        // Ignore storage errors
      }
    }
    return normalized
  } catch (error) {
    logger.debug('Unable to load portable layout.json, using local cache', {
      error,
    })
    return null
  }
}
