import type { StateCreator } from 'zustand'
import type { LucideIcon } from 'lucide-react'
import type {
  ActivityBarPosition,
  BottomPanelAlignment,
  BottomPanelMode,
  DockZone,
  LeftNavMode,
  PrimarySideBarPosition,
  RightDockMode,
  SavedLayoutPreset,
  UIDensity,
} from '@/core/plugin-api'
import type { FloatingWindowRect } from './window-geometry'

export interface FloatingWindowState {
  key: string
  rect: FloatingWindowRect
  z: number
  maximized: boolean
}

export type CanvasStyle = 'floating' | 'flush'
export type AccentColor =
  'indigo' | 'emerald' | 'violet' | 'amber' | 'rose' | 'slate'
export type { UIDensity }
export type ActivitySection = 'workspace' | 'plugins' | `plugin:${string}`

export interface RightDockPaneInstance {
  instanceId: string
  pageKey: string
  collapsed?: boolean
}

export interface UILayoutSlice {
  leftSidebarVisible: boolean
  leftNavMode: LeftNavMode
  rightSidebarVisible: boolean
  bottomPanelVisible: boolean
  activityBarPosition: ActivityBarPosition
  primarySideBarPosition: PrimarySideBarPosition
  statusBarVisible: boolean
  commandCenterVisible: boolean
  activeLayoutPresetId: string
  customLayoutPresets: SavedLayoutPreset[]
  layoutResetVersion: number

  toggleLeftSidebar: () => void
  setLeftSidebarVisible: (visible: boolean) => void
  setLeftNavMode: (mode: LeftNavMode) => void
  cycleLeftNavMode: () => void
  toggleRightSidebar: () => void
  setRightSidebarVisible: (visible: boolean) => void
  setActivityBarPosition: (position: ActivityBarPosition) => void
  cycleActivityBarPosition: () => void
  setPrimarySideBarPosition: (position: PrimarySideBarPosition) => void
  togglePrimarySideBarPosition: () => void
  setStatusBarVisible: (visible: boolean) => void
  toggleStatusBar: () => void
  setCommandCenterVisible: (visible: boolean) => void
  toggleCommandCenter: () => void
  applyLayoutPreset: (presetId: string) => void
  saveCustomLayoutPreset: (name: string) => SavedLayoutPreset
  deleteCustomLayoutPreset: (id: string) => void
  resetWorkbenchLayout: () => void
  hydrateWorkbenchLayout: () => Promise<void>
}

export interface UIDockSlice {
  rightDockMode: RightDockMode
  rightDockPanes: RightDockPaneInstance[]
  rightDockActiveInstanceId: string | null
  bottomPanelMaximized: boolean
  bottomPanelAlignment: BottomPanelAlignment
  bottomPanelMode: BottomPanelMode
  bottomPanelPanes: RightDockPaneInstance[]
  bottomPanelActiveInstanceId: string | null
  viewLocations: Record<string, DockZone>
  floatingModalPageKeys: string[]

  setRightDockMode: (mode: RightDockMode) => void
  openRightPane: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => string
  toggleRightPaneByKey: (pageKey: string) => void
  closeRightPane: (instanceId: string) => void
  closeAllRightPanes: () => void
  openFloatingPane: (pageKey: string) => void
  closeFloatingPane: (pageKey: string) => void
  toggleFloatingPane: (pageKey: string) => void
  setRightDockActiveInstance: (instanceId: string) => void
  toggleRightPaneCollapsed: (instanceId: string) => void
  reorderRightPane: (instanceId: string, direction: 'up' | 'down') => void
  replaceRightPanePage: (instanceId: string, pageKey: string) => void
  pruneRightDockPanes: (validPageKeys: readonly string[]) => void

  toggleBottomPanel: () => void
  setBottomPanelVisible: (visible: boolean) => void
  setBottomPanelMaximized: (maximized: boolean) => void
  toggleBottomPanelMaximized: () => void
  setBottomPanelAlignment: (alignment: BottomPanelAlignment) => void
  setBottomPanelMode: (mode: BottomPanelMode) => void
  openBottomPane: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => string
  closeBottomPane: (instanceId: string) => void
  setBottomPanelActiveInstance: (instanceId: string) => void
  reorderBottomPane: (instanceId: string, direction: 'up' | 'down') => void
  replaceBottomPanePage: (instanceId: string, pageKey: string) => void

  moveViewToZone: (pageKey: string, targetZone: DockZone) => void
  resetViewLocations: () => void
}

export interface AppearancePreferencesBatch {
  canvasStyle?: CanvasStyle
  accentColor?: AccentColor
  uiDensity?: UIDensity
  squareCorners?: boolean
  developerMode?: boolean
}

export interface UIAppearanceSlice {
  focusMode: boolean
  canvasStyle: CanvasStyle
  accentColor: AccentColor
  uiDensity: UIDensity
  squareCornersPreference: boolean
  windowFullscreen: boolean
  developerMode: boolean

  toggleFocusMode: () => void
  setFocusMode: (enabled: boolean) => void
  setCanvasStyle: (style: CanvasStyle) => void
  toggleCanvasStyle: () => void
  setAccentColor: (accent: AccentColor) => void
  setUiDensity: (density: UIDensity) => void
  setSquareCornersPreference: (enabled: boolean) => void
  setDeveloperMode: (enabled: boolean) => void
  setSquareCorners: (enabled: boolean) => void
  hydrateAppearanceFromPreferences: (batch: AppearancePreferencesBatch) => void
}

export interface UIModalSlice {
  activitySection: ActivitySection
  commandPaletteOpen: boolean
  preferencesOpen: boolean
  preferencesTab: string

  setActivitySection: (section: ActivitySection) => void
  toggleCommandPalette: () => void
  setCommandPaletteOpen: (open: boolean) => void
  togglePreferences: () => void
  setPreferencesOpen: (open: boolean, tab?: string) => void
  setPreferencesTab: (tab: string) => void
  openPreferences: (tab?: string) => void
}

export interface UIWindowSlice {
  floatingWindows: FloatingWindowState[]
  /** Last known geometry per window key (persisted) */
  floatingWindowRects: Record<string, FloatingWindowRect>

  openFloatingWindow: (key: string, rect: FloatingWindowRect) => void
  closeFloatingWindow: (key: string) => void
  focusFloatingWindow: (key: string) => void
  setFloatingWindowRect: (key: string, rect: FloatingWindowRect) => void
  toggleFloatingWindowMaximized: (key: string) => void
}

export interface ResolvedContextMenuActionItem {
  id: string
  label: string
  icon?: LucideIcon
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  danger?: boolean
  onSelect: () => void | Promise<void>
}

export type ResolvedContextMenuEntry =
  | ResolvedContextMenuActionItem
  | { type: 'separator' }
  | { type: 'label'; label: string }

export interface ActiveContextMenuState {
  x: number
  y: number
  entries: ResolvedContextMenuEntry[]
  onDismiss?: () => void
}

export interface UIContextMenuSlice {
  activeContextMenu: ActiveContextMenuState | null
  statusBarLanguageVisible: boolean
  statusBarHintsVisible: boolean
  hiddenStatusBarPluginKeys: string[]

  openContextMenu: (menu: ActiveContextMenuState) => void
  closeContextMenu: (selectedId?: string) => void
  setStatusBarLanguageVisible: (visible: boolean) => void
  setStatusBarHintsVisible: (visible: boolean) => void
  toggleStatusBarPluginKey: (key: string) => void
}

export type UIState = UILayoutSlice &
  UIDockSlice &
  UIAppearanceSlice &
  UIModalSlice &
  UIWindowSlice &
  UIContextMenuSlice

export type UISliceCreator<T> = StateCreator<
  UIState,
  [['zustand/devtools', never]],
  [],
  T
>
