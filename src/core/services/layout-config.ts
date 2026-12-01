import { z } from 'zod'
import type {
  DockZone,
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

const DockZoneSchema = z.enum(['left-sidebar', 'right-sidebar', 'bottom-panel'])

const LayoutSnapshotSchema = z
  .object({
    leftSidebarVisible: z
      .boolean()
      .catch(DEFAULT_WORKBENCH_LAYOUT.leftSidebarVisible),
    leftNavMode: z
      .enum(['dual', 'tree', 'compact'])
      .catch(DEFAULT_WORKBENCH_LAYOUT.leftNavMode),
    rightSidebarVisible: z
      .boolean()
      .catch(DEFAULT_WORKBENCH_LAYOUT.rightSidebarVisible),
    rightDockMode: z
      .preprocess(
        // Legacy overlay 'drawer' mode migrated to a docked tabs sidebar
        value => (value === 'drawer' ? 'tabs' : value),
        z.enum(['tabs', 'split', 'columns', 'stack'])
      )
      .catch(DEFAULT_WORKBENCH_LAYOUT.rightDockMode),
    bottomPanelVisible: z
      .boolean()
      .catch(DEFAULT_WORKBENCH_LAYOUT.bottomPanelVisible),
    bottomPanelAlignment: z
      .enum(['center', 'justify', 'left', 'right'])
      .catch(DEFAULT_WORKBENCH_LAYOUT.bottomPanelAlignment),
    bottomPanelMode: z
      .enum(['tabs', 'split'])
      .catch(DEFAULT_WORKBENCH_LAYOUT.bottomPanelMode),
    activityBarPosition: z
      .enum(['side', 'top', 'hidden'])
      .catch(DEFAULT_WORKBENCH_LAYOUT.activityBarPosition),
    primarySideBarPosition: z
      .enum(['left', 'right'])
      .catch(DEFAULT_WORKBENCH_LAYOUT.primarySideBarPosition),
    statusBarVisible: z
      .boolean()
      .catch(DEFAULT_WORKBENCH_LAYOUT.statusBarVisible),
    commandCenterVisible: z
      .boolean()
      .catch(DEFAULT_WORKBENCH_LAYOUT.commandCenterVisible),
    canvasStyle: z.enum(['floating', 'flush']).catch('floating'),
  })
  .catch({ ...DEFAULT_WORKBENCH_LAYOUT })

const RawPaneSchema = z.object({
  instanceId: z.string(),
  pageKey: z.string(),
  collapsed: z.boolean().optional(),
})

function normalizePanes(raw: unknown, limit: number): PersistedDockPane[] {
  if (!Array.isArray(raw)) return []
  const panes: PersistedDockPane[] = []
  for (const item of raw) {
    const parsed = RawPaneSchema.safeParse(item)
    if (!parsed.success) continue
    panes.push({
      instanceId: parsed.data.instanceId,
      pageKey: parsed.data.pageKey,
      collapsed: Boolean(parsed.data.collapsed),
    })
    if (panes.length >= limit) break
  }
  return panes
}

function normalizeViewLocations(raw: unknown): Record<string, DockZone> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, DockZone> = {}
  for (const [key, val] of Object.entries(raw)) {
    const parsed = DockZoneSchema.safeParse(val)
    if (parsed.success) {
      result[key] = parsed.data
    }
  }
  return result
}

const RawPresetHeaderSchema = z.object({
  id: z.string(),
  name: z.string(),
  layout: z.unknown().optional(),
})

function normalizeCustomPresets(raw: unknown): SavedLayoutPreset[] {
  if (!Array.isArray(raw)) return []
  const presets: SavedLayoutPreset[] = []
  for (const item of raw) {
    const parsed = RawPresetHeaderSchema.safeParse(item)
    if (!parsed.success) continue
    const trimmed = parsed.data.name.trim()
    if (!trimmed) continue
    presets.push({
      id: parsed.data.id,
      name: trimmed.slice(0, 40),
      builtin: false,
      layout: LayoutSnapshotSchema.parse(parsed.data.layout ?? {}),
    })
    if (presets.length >= 20) break
  }
  return presets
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
    layout: LayoutSnapshotSchema.parse(obj.layout ?? {}),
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
