import { DEFAULT_WORKBENCH_LAYOUT } from '@/core/layout/layout-presets'
import {
  persistWorkbenchLayout,
  readCachedWorkbenchLayout,
  type PersistedWorkbenchLayout,
} from '@/core/services/layout-config'
import type { WorkbenchLayoutSnapshot } from '@/core/plugin-api'
import type { AccentColor, CanvasStyle, UIDensity, UIState } from './types'

const LEGACY_CANVAS_STYLE_STORAGE_KEY = 'app.canvasStyle'

function readLegacyCanvasStyle(): CanvasStyle {
  try {
    const saved = window.localStorage.getItem(LEGACY_CANVAS_STYLE_STORAGE_KEY)
    return saved === 'flush' ? 'flush' : 'floating'
  } catch {
    return 'floating'
  }
}

export const cachedWorkbenchLayout = readCachedWorkbenchLayout()
export const initialWorkbenchLayout: WorkbenchLayoutSnapshot =
  cachedWorkbenchLayout?.layout ?? {
    ...DEFAULT_WORKBENCH_LAYOUT,
    canvasStyle: readLegacyCanvasStyle(),
  }

export function extractLayoutSnapshot(state: {
  leftSidebarVisible: UIState['leftSidebarVisible']
  leftNavMode: UIState['leftNavMode']
  rightSidebarVisible: UIState['rightSidebarVisible']
  rightDockMode: UIState['rightDockMode']
  bottomPanelVisible: UIState['bottomPanelVisible']
  bottomPanelAlignment: UIState['bottomPanelAlignment']
  bottomPanelMode: UIState['bottomPanelMode']
  activityBarPosition: UIState['activityBarPosition']
  primarySideBarPosition: UIState['primarySideBarPosition']
  statusBarVisible: UIState['statusBarVisible']
  commandCenterVisible: UIState['commandCenterVisible']
  canvasStyle: UIState['canvasStyle']
}): WorkbenchLayoutSnapshot {
  return {
    leftSidebarVisible: state.leftSidebarVisible,
    leftNavMode: state.leftNavMode,
    rightSidebarVisible: state.rightSidebarVisible,
    rightDockMode: state.rightDockMode,
    bottomPanelVisible: state.bottomPanelVisible,
    bottomPanelAlignment: state.bottomPanelAlignment,
    bottomPanelMode: state.bottomPanelMode,
    activityBarPosition: state.activityBarPosition,
    primarySideBarPosition: state.primarySideBarPosition,
    statusBarVisible: state.statusBarVisible,
    commandCenterVisible: state.commandCenterVisible,
    canvasStyle: state.canvasStyle,
  }
}

export function persistFromState(state: UIState): void {
  const payload: PersistedWorkbenchLayout = {
    version: 1,
    activePresetId: state.activeLayoutPresetId,
    layout: extractLayoutSnapshot(state),
    rightDockPanes: state.rightDockPanes,
    bottomPanelPanes: state.bottomPanelPanes,
    viewLocations: state.viewLocations,
    customPresets: state.customLayoutPresets,
  }
  persistWorkbenchLayout(payload)
}

export function syncDomAccent(accentColor: AccentColor): void {
  document.documentElement.dataset.accent = accentColor
}

export function syncDomDensity(uiDensity: UIDensity): void {
  document.documentElement.dataset.density = uiDensity
}

export function syncDomSquareCorners(enabled: boolean): void {
  document.documentElement.classList.toggle('square-corners', enabled)
}
