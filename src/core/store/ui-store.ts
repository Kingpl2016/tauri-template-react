import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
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
  WorkbenchLayoutSnapshot,
} from '@/core/plugin-api'
import {
  BUILTIN_LAYOUT_PRESETS,
  DEFAULT_WORKBENCH_LAYOUT,
  findBuiltinLayoutPreset,
} from '@/core/layout/layout-presets'
import {
  loadPortableWorkbenchLayout,
  persistWorkbenchLayout,
  readCachedWorkbenchLayout,
  type PersistedWorkbenchLayout,
} from '@/core/services/layout-config'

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

export const BUILTIN_OUTPUT_PAGE_KEY = 'builtin:output'
export const MAX_RIGHT_SPLIT_PANES = 4
export const MAX_BOTTOM_SPLIT_PANES = 3

const LEGACY_CANVAS_STYLE_STORAGE_KEY = 'app.canvasStyle'

let paneInstanceSeq = 0
function nextPaneInstanceId(): string {
  paneInstanceSeq += 1
  return `pane-${paneInstanceSeq}-${Date.now().toString(36)}`
}

function readLegacyCanvasStyle(): CanvasStyle {
  try {
    const saved = window.localStorage.getItem(LEGACY_CANVAS_STYLE_STORAGE_KEY)
    return saved === 'flush' ? 'flush' : 'floating'
  } catch {
    return 'floating'
  }
}

function extractLayoutSnapshot(state: {
  leftSidebarVisible: boolean
  leftNavMode: LeftNavMode
  rightSidebarVisible: boolean
  rightDockMode: RightDockMode
  bottomPanelVisible: boolean
  bottomPanelAlignment: BottomPanelAlignment
  bottomPanelMode: BottomPanelMode
  activityBarPosition: ActivityBarPosition
  primarySideBarPosition: PrimarySideBarPosition
  statusBarVisible: boolean
  commandCenterVisible: boolean
  canvasStyle: CanvasStyle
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

function persistFromState(state: UIState): void {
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

interface UIState {
  leftSidebarVisible: boolean
  leftNavMode: LeftNavMode
  rightSidebarVisible: boolean
  rightDockMode: RightDockMode
  rightDockPanes: RightDockPaneInstance[]
  rightDockActiveInstanceId: string | null
  bottomPanelVisible: boolean
  bottomPanelMaximized: boolean
  bottomPanelAlignment: BottomPanelAlignment
  bottomPanelMode: BottomPanelMode
  bottomPanelPanes: RightDockPaneInstance[]
  bottomPanelActiveInstanceId: string | null
  activityBarPosition: ActivityBarPosition
  primarySideBarPosition: PrimarySideBarPosition
  statusBarVisible: boolean
  commandCenterVisible: boolean
  viewLocations: Record<string, DockZone>
  activeLayoutPresetId: string
  customLayoutPresets: SavedLayoutPreset[]
  layoutResetVersion: number
  focusMode: boolean
  canvasStyle: CanvasStyle
  accentColor: AccentColor
  uiDensity: UIDensity
  squareCornersPreference: boolean
  windowFullscreen: boolean
  developerMode: boolean
  activitySection: ActivitySection
  commandPaletteOpen: boolean
  preferencesOpen: boolean
  preferencesTab: string
  floatingModalPageKeys: string[]

  toggleLeftSidebar: () => void
  setLeftSidebarVisible: (visible: boolean) => void
  setLeftNavMode: (mode: LeftNavMode) => void
  cycleLeftNavMode: () => void
  toggleRightSidebar: () => void
  setRightSidebarVisible: (visible: boolean) => void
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

  setActivityBarPosition: (position: ActivityBarPosition) => void
  cycleActivityBarPosition: () => void
  setPrimarySideBarPosition: (position: PrimarySideBarPosition) => void
  togglePrimarySideBarPosition: () => void
  setStatusBarVisible: (visible: boolean) => void
  toggleStatusBar: () => void
  setCommandCenterVisible: (visible: boolean) => void
  toggleCommandCenter: () => void

  moveViewToZone: (pageKey: string, targetZone: DockZone) => void
  resetViewLocations: () => void

  applyLayoutPreset: (presetId: string) => void
  saveCustomLayoutPreset: (name: string) => SavedLayoutPreset
  deleteCustomLayoutPreset: (id: string) => void
  resetWorkbenchLayout: () => void
  hydrateWorkbenchLayout: () => Promise<void>

  toggleFocusMode: () => void
  setFocusMode: (enabled: boolean) => void
  setCanvasStyle: (style: CanvasStyle) => void
  toggleCanvasStyle: () => void
  setAccentColor: (accent: AccentColor) => void
  setUiDensity: (density: UIDensity) => void
  setSquareCornersPreference: (enabled: boolean) => void
  setDeveloperMode: (enabled: boolean) => void
  setActivitySection: (section: ActivitySection) => void
  toggleCommandPalette: () => void
  setCommandPaletteOpen: (open: boolean) => void
  togglePreferences: () => void
  setPreferencesOpen: (open: boolean, tab?: string) => void
  setPreferencesTab: (tab: string) => void
  openPreferences: (tab?: string) => void
  setSquareCorners: (enabled: boolean) => void
}

const cached = readCachedWorkbenchLayout()
const initialLayout: WorkbenchLayoutSnapshot = cached?.layout ?? {
  ...DEFAULT_WORKBENCH_LAYOUT,
  canvasStyle: readLegacyCanvasStyle(),
}
const initialRightDockPanes = cached?.rightDockPanes ?? []
const initialBottomPanelPanes = cached?.bottomPanelPanes ?? []

export const useUIStore = create<UIState>()(
  devtools(
    (set, get) => ({
      leftSidebarVisible: initialLayout.leftSidebarVisible,
      leftNavMode: initialLayout.leftNavMode,
      rightSidebarVisible: initialLayout.rightSidebarVisible,
      rightDockMode: initialLayout.rightDockMode,
      rightDockPanes: initialRightDockPanes,
      rightDockActiveInstanceId: initialRightDockPanes[0]?.instanceId ?? null,
      bottomPanelVisible: initialLayout.bottomPanelVisible,
      bottomPanelMaximized: false,
      bottomPanelAlignment: initialLayout.bottomPanelAlignment,
      bottomPanelMode: initialLayout.bottomPanelMode,
      bottomPanelPanes: initialBottomPanelPanes,
      bottomPanelActiveInstanceId:
        initialBottomPanelPanes[0]?.instanceId ?? null,
      activityBarPosition: initialLayout.activityBarPosition,
      primarySideBarPosition: initialLayout.primarySideBarPosition,
      statusBarVisible: initialLayout.statusBarVisible,
      commandCenterVisible: initialLayout.commandCenterVisible,
      viewLocations: cached?.viewLocations ?? {},
      activeLayoutPresetId: cached?.activePresetId ?? 'studio',
      customLayoutPresets: cached?.customPresets ?? [],
      layoutResetVersion: 0,
      focusMode: false,
      canvasStyle: initialLayout.canvasStyle,
      accentColor: 'indigo',
      uiDensity: 'default',
      squareCornersPreference: false,
      windowFullscreen: false,
      developerMode: false,
      activitySection: 'workspace',
      commandPaletteOpen: false,
      preferencesOpen: false,
      preferencesTab: 'general',
      floatingModalPageKeys: [],

      toggleLeftSidebar: () => {
        set(
          state =>
            state.focusMode
              ? { focusMode: false, leftSidebarVisible: true }
              : { leftSidebarVisible: !state.leftSidebarVisible },
          undefined,
          'toggleLeftSidebar'
        )
        persistFromState(get())
      },

      setLeftSidebarVisible: visible => {
        set(
          state => ({
            leftSidebarVisible: visible,
            focusMode: visible ? false : state.focusMode,
          }),
          undefined,
          'setLeftSidebarVisible'
        )
        persistFromState(get())
      },

      setLeftNavMode: leftNavMode => {
        set(
          state => ({
            leftNavMode,
            leftSidebarVisible:
              leftNavMode === 'dual' ? state.leftSidebarVisible : true,
            focusMode: false,
            activeLayoutPresetId: 'custom',
          }),
          undefined,
          'setLeftNavMode'
        )
        persistFromState(get())
      },

      cycleLeftNavMode: () => {
        const order: LeftNavMode[] = ['dual', 'tree', 'compact']
        const current = get().leftNavMode
        const next =
          order[(order.indexOf(current) + 1) % order.length] ?? 'dual'
        get().setLeftNavMode(next)
      },

      toggleRightSidebar: () => {
        set(
          state =>
            state.focusMode
              ? { focusMode: false, rightSidebarVisible: true }
              : { rightSidebarVisible: !state.rightSidebarVisible },
          undefined,
          'toggleRightSidebar'
        )
        persistFromState(get())
      },

      setRightSidebarVisible: visible => {
        set(
          state => ({
            rightSidebarVisible: visible,
            focusMode: visible ? false : state.focusMode,
          }),
          undefined,
          'setRightSidebarVisible'
        )
        persistFromState(get())
      },

      setRightDockMode: mode => {
        set({ rightDockMode: mode }, undefined, 'setRightDockMode')
        persistFromState(get())
      },

      openRightPane: (pageKey, options) => {
        let resolvedId = ''
        set(
          state => {
            const wantDuplicate = Boolean(options?.duplicate)
            const wantSplit = Boolean(options?.split)

            if (!wantDuplicate) {
              const existing = state.rightDockPanes.find(
                pane => pane.pageKey === pageKey
              )
              if (existing) {
                resolvedId = existing.instanceId
                const nextPanes = existing.collapsed
                  ? state.rightDockPanes.map(pane =>
                      pane.instanceId === existing.instanceId
                        ? { ...pane, collapsed: false }
                        : pane
                    )
                  : state.rightDockPanes
                const nextMode: RightDockMode =
                  wantSplit && state.rightDockMode === 'tabs'
                    ? 'split'
                    : state.rightDockMode
                return {
                  rightDockPanes: nextPanes,
                  rightDockActiveInstanceId: existing.instanceId,
                  rightDockMode: nextMode,
                  rightSidebarVisible: true,
                  focusMode: false,
                }
              }
            }

            const instanceId = nextPaneInstanceId()
            resolvedId = instanceId
            const nextPane: RightDockPaneInstance = {
              instanceId,
              pageKey,
              collapsed: false,
            }

            let nextPanes = [...state.rightDockPanes, nextPane]
            if (nextPanes.length > MAX_RIGHT_SPLIT_PANES) {
              const dropIdx = nextPanes.findIndex(
                p =>
                  p.instanceId !== state.rightDockActiveInstanceId &&
                  p.instanceId !== instanceId
              )
              if (dropIdx !== -1) {
                nextPanes = nextPanes.filter((_, i) => i !== dropIdx)
              } else {
                nextPanes = nextPanes.slice(-MAX_RIGHT_SPLIT_PANES)
              }
            }

            const nextMode: RightDockMode =
              (wantSplit || wantDuplicate) && state.rightDockMode === 'tabs'
                ? 'split'
                : state.rightDockMode

            return {
              rightDockPanes: nextPanes,
              rightDockActiveInstanceId: instanceId,
              rightDockMode: nextMode,
              rightSidebarVisible: true,
              focusMode: false,
            }
          },
          undefined,
          'openRightPane'
        )
        persistFromState(get())
        return resolvedId
      },

      toggleRightPaneByKey: pageKey => {
        const state = get()
        const matches = state.rightDockPanes.filter(p => p.pageKey === pageKey)
        if (state.rightSidebarVisible && matches.length > 0) {
          const nextPanes = state.rightDockPanes.filter(
            p => p.pageKey !== pageKey
          )
          if (nextPanes.length === 0) {
            set(
              {
                rightDockPanes: [],
                rightDockActiveInstanceId: null,
                rightSidebarVisible: false,
              },
              undefined,
              'toggleRightPaneByKey:closeLast'
            )
          } else {
            const nextActive = nextPanes.some(
              p => p.instanceId === state.rightDockActiveInstanceId
            )
              ? state.rightDockActiveInstanceId
              : (nextPanes[nextPanes.length - 1]?.instanceId ?? null)
            set(
              {
                rightDockPanes: nextPanes,
                rightDockActiveInstanceId: nextActive,
              },
              undefined,
              'toggleRightPaneByKey:remove'
            )
          }
          persistFromState(get())
          return
        }

        // If sidebar was hidden but pane was previously remembered, re-open cleanly
        if (!state.rightSidebarVisible && matches.length > 0) {
          set(
            {
              rightDockActiveInstanceId: matches[0]?.instanceId ?? null,
              rightSidebarVisible: true,
              focusMode: false,
            },
            undefined,
            'toggleRightPaneByKey:reveal'
          )
          persistFromState(get())
          return
        }

        // Open new pane; if another pane is already visible in tabs mode, auto-switch to split for multi-select ergonomics
        const shouldSplit =
          state.rightSidebarVisible && state.rightDockPanes.length > 0
        get().openRightPane(pageKey, { split: shouldSplit })
      },

      closeRightPane: instanceId => {
        set(
          state => {
            const nextPanes = state.rightDockPanes.filter(
              pane => pane.instanceId !== instanceId
            )
            if (nextPanes.length === 0) {
              return {
                rightDockPanes: [],
                rightDockActiveInstanceId: null,
                rightSidebarVisible: false,
              }
            }
            const nextActive =
              state.rightDockActiveInstanceId === instanceId
                ? (nextPanes[nextPanes.length - 1]?.instanceId ?? null)
                : state.rightDockActiveInstanceId
            return {
              rightDockPanes: nextPanes,
              rightDockActiveInstanceId: nextActive,
            }
          },
          undefined,
          'closeRightPane'
        )
        persistFromState(get())
      },

      closeAllRightPanes: () => {
        set(
          {
            rightDockPanes: [],
            rightDockActiveInstanceId: null,
            rightSidebarVisible: false,
          },
          undefined,
          'closeAllRightPanes'
        )
        persistFromState(get())
      },

      openFloatingPane: pageKey => {
        set(
          state => ({
            floatingModalPageKeys: state.floatingModalPageKeys.includes(pageKey)
              ? state.floatingModalPageKeys
              : [...state.floatingModalPageKeys, pageKey],
          }),
          undefined,
          'openFloatingPane'
        )
      },

      closeFloatingPane: pageKey => {
        set(
          state => ({
            floatingModalPageKeys: state.floatingModalPageKeys.filter(
              k => k !== pageKey
            ),
          }),
          undefined,
          'closeFloatingPane'
        )
      },

      toggleFloatingPane: pageKey => {
        const exists = get().floatingModalPageKeys.includes(pageKey)
        if (exists) {
          get().closeFloatingPane(pageKey)
        } else {
          get().openFloatingPane(pageKey)
        }
      },

      setRightDockActiveInstance: instanceId => {
        set(
          state => {
            if (!state.rightDockPanes.some(p => p.instanceId === instanceId)) {
              return state
            }
            return {
              rightDockActiveInstanceId: instanceId,
              rightSidebarVisible: true,
              focusMode: false,
            }
          },
          undefined,
          'setRightDockActiveInstance'
        )
      },

      toggleRightPaneCollapsed: instanceId => {
        set(
          state => ({
            rightDockPanes: state.rightDockPanes.map(pane =>
              pane.instanceId === instanceId
                ? { ...pane, collapsed: !pane.collapsed }
                : pane
            ),
          }),
          undefined,
          'toggleRightPaneCollapsed'
        )
        persistFromState(get())
      },

      reorderRightPane: (instanceId, direction) => {
        set(
          state => {
            const idx = state.rightDockPanes.findIndex(
              pane => pane.instanceId === instanceId
            )
            if (idx === -1) return state
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1
            if (targetIdx < 0 || targetIdx >= state.rightDockPanes.length) {
              return state
            }
            const nextPanes = [...state.rightDockPanes]
            const current = nextPanes[idx]
            const swap = nextPanes[targetIdx]
            if (!current || !swap) return state
            nextPanes[idx] = swap
            nextPanes[targetIdx] = current
            return { rightDockPanes: nextPanes }
          },
          undefined,
          'reorderRightPane'
        )
        persistFromState(get())
      },

      replaceRightPanePage: (instanceId, pageKey) => {
        set(
          state => ({
            rightDockPanes: state.rightDockPanes.map(pane =>
              pane.instanceId === instanceId
                ? { ...pane, pageKey, collapsed: false }
                : pane
            ),
          }),
          undefined,
          'replaceRightPanePage'
        )
        persistFromState(get())
      },

      pruneRightDockPanes: validPageKeys => {
        set(
          state => {
            const validSet = new Set(validPageKeys)
            const nextPanes = state.rightDockPanes.filter(pane =>
              validSet.has(pane.pageKey)
            )
            if (nextPanes.length === state.rightDockPanes.length) {
              return state
            }
            const nextActive = nextPanes.some(
              p => p.instanceId === state.rightDockActiveInstanceId
            )
              ? state.rightDockActiveInstanceId
              : (nextPanes[0]?.instanceId ?? null)
            return {
              rightDockPanes: nextPanes,
              rightDockActiveInstanceId: nextActive,
              rightSidebarVisible:
                nextPanes.length > 0 ? state.rightSidebarVisible : false,
            }
          },
          undefined,
          'pruneRightDockPanes'
        )
        persistFromState(get())
      },

      toggleBottomPanel: () => {
        set(
          state =>
            state.focusMode
              ? { focusMode: false, bottomPanelVisible: true }
              : {
                  bottomPanelVisible: !state.bottomPanelVisible,
                  bottomPanelMaximized: state.bottomPanelVisible
                    ? false
                    : state.bottomPanelMaximized,
                },
          undefined,
          'toggleBottomPanel'
        )
        persistFromState(get())
      },

      setBottomPanelVisible: visible => {
        set(
          state => ({
            bottomPanelVisible: visible,
            bottomPanelMaximized: visible ? state.bottomPanelMaximized : false,
            focusMode: visible ? false : state.focusMode,
          }),
          undefined,
          'setBottomPanelVisible'
        )
        persistFromState(get())
      },

      setBottomPanelMaximized: maximized => {
        set(
          state => ({
            bottomPanelMaximized: maximized,
            bottomPanelVisible: maximized ? true : state.bottomPanelVisible,
          }),
          undefined,
          'setBottomPanelMaximized'
        )
      },

      toggleBottomPanelMaximized: () => {
        set(
          state => ({
            bottomPanelMaximized: !state.bottomPanelMaximized,
            bottomPanelVisible: !state.bottomPanelMaximized
              ? true
              : state.bottomPanelVisible,
          }),
          undefined,
          'toggleBottomPanelMaximized'
        )
      },

      setBottomPanelAlignment: bottomPanelAlignment => {
        set(
          { bottomPanelAlignment, activeLayoutPresetId: 'custom' },
          undefined,
          'setBottomPanelAlignment'
        )
        persistFromState(get())
      },

      setBottomPanelMode: bottomPanelMode => {
        set({ bottomPanelMode }, undefined, 'setBottomPanelMode')
        persistFromState(get())
      },

      openBottomPane: (pageKey, options) => {
        let resolvedId = ''
        set(
          state => {
            const wantDuplicate = Boolean(options?.duplicate)
            const wantSplit = Boolean(options?.split)

            if (!wantDuplicate) {
              const existing = state.bottomPanelPanes.find(
                pane => pane.pageKey === pageKey
              )
              if (existing) {
                resolvedId = existing.instanceId
                const nextMode: BottomPanelMode =
                  wantSplit && state.bottomPanelMode === 'tabs'
                    ? 'split'
                    : state.bottomPanelMode
                return {
                  bottomPanelActiveInstanceId: existing.instanceId,
                  bottomPanelMode: nextMode,
                  bottomPanelVisible: true,
                  focusMode: false,
                }
              }
            }

            const instanceId = nextPaneInstanceId()
            resolvedId = instanceId
            let nextPanes: RightDockPaneInstance[] = [
              ...state.bottomPanelPanes,
              { instanceId, pageKey, collapsed: false },
            ]
            if (nextPanes.length > MAX_BOTTOM_SPLIT_PANES) {
              nextPanes = nextPanes.slice(-MAX_BOTTOM_SPLIT_PANES)
            }
            const nextMode: BottomPanelMode =
              (wantSplit || wantDuplicate) && state.bottomPanelMode === 'tabs'
                ? 'split'
                : state.bottomPanelMode

            return {
              bottomPanelPanes: nextPanes,
              bottomPanelActiveInstanceId: instanceId,
              bottomPanelMode: nextMode,
              bottomPanelVisible: true,
              focusMode: false,
            }
          },
          undefined,
          'openBottomPane'
        )
        persistFromState(get())
        return resolvedId
      },

      closeBottomPane: instanceId => {
        set(
          state => {
            const nextPanes = state.bottomPanelPanes.filter(
              p => p.instanceId !== instanceId
            )
            if (nextPanes.length === 0) {
              return {
                bottomPanelPanes: [],
                bottomPanelActiveInstanceId: null,
                bottomPanelVisible: false,
                bottomPanelMaximized: false,
              }
            }
            const nextActive =
              state.bottomPanelActiveInstanceId === instanceId
                ? (nextPanes[nextPanes.length - 1]?.instanceId ?? null)
                : state.bottomPanelActiveInstanceId
            return {
              bottomPanelPanes: nextPanes,
              bottomPanelActiveInstanceId: nextActive,
            }
          },
          undefined,
          'closeBottomPane'
        )
        persistFromState(get())
      },

      setBottomPanelActiveInstance: instanceId => {
        set(
          state => {
            if (
              !state.bottomPanelPanes.some(p => p.instanceId === instanceId)
            ) {
              return state
            }
            return {
              bottomPanelActiveInstanceId: instanceId,
              bottomPanelVisible: true,
              focusMode: false,
            }
          },
          undefined,
          'setBottomPanelActiveInstance'
        )
      },

      reorderBottomPane: (instanceId, direction) => {
        set(
          state => {
            const idx = state.bottomPanelPanes.findIndex(
              p => p.instanceId === instanceId
            )
            if (idx === -1) return state
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1
            if (targetIdx < 0 || targetIdx >= state.bottomPanelPanes.length) {
              return state
            }
            const nextPanes = [...state.bottomPanelPanes]
            const current = nextPanes[idx]
            const swap = nextPanes[targetIdx]
            if (!current || !swap) return state
            nextPanes[idx] = swap
            nextPanes[targetIdx] = current
            return { bottomPanelPanes: nextPanes }
          },
          undefined,
          'reorderBottomPane'
        )
        persistFromState(get())
      },

      replaceBottomPanePage: (instanceId, pageKey) => {
        set(
          state => ({
            bottomPanelPanes: state.bottomPanelPanes.map(p =>
              p.instanceId === instanceId ? { ...p, pageKey } : p
            ),
          }),
          undefined,
          'replaceBottomPanePage'
        )
        persistFromState(get())
      },

      setActivityBarPosition: activityBarPosition => {
        set(
          { activityBarPosition, activeLayoutPresetId: 'custom' },
          undefined,
          'setActivityBarPosition'
        )
        persistFromState(get())
      },

      cycleActivityBarPosition: () => {
        const order: ActivityBarPosition[] = ['side', 'top', 'hidden']
        const current = get().activityBarPosition
        const next =
          order[(order.indexOf(current) + 1) % order.length] ?? 'side'
        get().setActivityBarPosition(next)
      },

      setPrimarySideBarPosition: primarySideBarPosition => {
        set(
          { primarySideBarPosition, activeLayoutPresetId: 'custom' },
          undefined,
          'setPrimarySideBarPosition'
        )
        persistFromState(get())
      },

      togglePrimarySideBarPosition: () => {
        const next: PrimarySideBarPosition =
          get().primarySideBarPosition === 'left' ? 'right' : 'left'
        get().setPrimarySideBarPosition(next)
      },

      setStatusBarVisible: statusBarVisible => {
        set(
          { statusBarVisible, activeLayoutPresetId: 'custom' },
          undefined,
          'setStatusBarVisible'
        )
        persistFromState(get())
      },

      toggleStatusBar: () => {
        get().setStatusBarVisible(!get().statusBarVisible)
      },

      setCommandCenterVisible: commandCenterVisible => {
        set(
          { commandCenterVisible, activeLayoutPresetId: 'custom' },
          undefined,
          'setCommandCenterVisible'
        )
        persistFromState(get())
      },

      toggleCommandCenter: () => {
        get().setCommandCenterVisible(!get().commandCenterVisible)
      },

      moveViewToZone: (pageKey, targetZone) => {
        set(
          state => {
            const nextLocations: Record<string, DockZone> = {
              ...state.viewLocations,
              [pageKey]: targetZone,
            }
            // Remove moved pane from zones it no longer belongs to
            const nextRightPanes =
              targetZone === 'right-sidebar'
                ? state.rightDockPanes
                : state.rightDockPanes.filter(p => p.pageKey !== pageKey)
            const nextBottomPanes =
              targetZone === 'bottom-panel'
                ? state.bottomPanelPanes
                : state.bottomPanelPanes.filter(p => p.pageKey !== pageKey)

            return {
              viewLocations: nextLocations,
              rightDockPanes: nextRightPanes,
              rightDockActiveInstanceId: nextRightPanes.some(
                p => p.instanceId === state.rightDockActiveInstanceId
              )
                ? state.rightDockActiveInstanceId
                : (nextRightPanes[0]?.instanceId ?? null),
              rightSidebarVisible:
                targetZone === 'right-sidebar'
                  ? true
                  : nextRightPanes.length > 0
                    ? state.rightSidebarVisible
                    : false,
              bottomPanelPanes: nextBottomPanes,
              bottomPanelActiveInstanceId: nextBottomPanes.some(
                p => p.instanceId === state.bottomPanelActiveInstanceId
              )
                ? state.bottomPanelActiveInstanceId
                : (nextBottomPanes[0]?.instanceId ?? null),
              leftSidebarVisible:
                targetZone === 'left-sidebar' ? true : state.leftSidebarVisible,
              bottomPanelVisible:
                targetZone === 'bottom-panel' ? true : state.bottomPanelVisible,
            }
          },
          undefined,
          'moveViewToZone'
        )

        if (targetZone === 'right-sidebar') {
          get().openRightPane(pageKey)
        } else if (targetZone === 'bottom-panel') {
          get().openBottomPane(pageKey)
        } else {
          persistFromState(get())
        }
      },

      resetViewLocations: () => {
        set({ viewLocations: {} }, undefined, 'resetViewLocations')
        persistFromState(get())
      },

      applyLayoutPreset: presetId => {
        const preset =
          findBuiltinLayoutPreset(presetId) ??
          get().customLayoutPresets.find(item => item.id === presetId)
        if (!preset) return
        set(
          state => ({
            ...preset.layout,
            activeLayoutPresetId: preset.id,
            bottomPanelMaximized: false,
            focusMode: false,
            layoutResetVersion: state.layoutResetVersion + 1,
          }),
          undefined,
          'applyLayoutPreset'
        )
        persistFromState(get())
      },

      saveCustomLayoutPreset: name => {
        const trimmed = name.trim().slice(0, 40) || 'Custom'
        const id = `custom-${Date.now().toString(36)}`
        const preset: SavedLayoutPreset = {
          id,
          name: trimmed,
          builtin: false,
          layout: extractLayoutSnapshot(get()),
        }
        set(
          state => ({
            customLayoutPresets: [...state.customLayoutPresets, preset].slice(
              -20
            ),
            activeLayoutPresetId: id,
          }),
          undefined,
          'saveCustomLayoutPreset'
        )
        persistFromState(get())
        return preset
      },

      deleteCustomLayoutPreset: id => {
        set(
          state => ({
            customLayoutPresets: state.customLayoutPresets.filter(
              item => item.id !== id
            ),
            activeLayoutPresetId:
              state.activeLayoutPresetId === id
                ? 'custom'
                : state.activeLayoutPresetId,
          }),
          undefined,
          'deleteCustomLayoutPreset'
        )
        persistFromState(get())
      },

      resetWorkbenchLayout: () => {
        const defaultPreset = BUILTIN_LAYOUT_PRESETS[0]
        set(
          state => ({
            ...(defaultPreset?.layout ?? DEFAULT_WORKBENCH_LAYOUT),
            rightDockPanes: [],
            rightDockActiveInstanceId: null,
            bottomPanelPanes: [],
            bottomPanelActiveInstanceId: null,
            bottomPanelMaximized: false,
            viewLocations: {},
            activeLayoutPresetId: 'studio',
            focusMode: false,
            layoutResetVersion: state.layoutResetVersion + 1,
          }),
          undefined,
          'resetWorkbenchLayout'
        )
        persistFromState(get())
      },

      hydrateWorkbenchLayout: async () => {
        const portable = await loadPortableWorkbenchLayout()
        if (!portable) return
        set(
          {
            ...portable.layout,
            activeLayoutPresetId: portable.activePresetId,
            rightDockPanes: portable.rightDockPanes,
            rightDockActiveInstanceId:
              portable.rightDockPanes[0]?.instanceId ?? null,
            bottomPanelPanes: portable.bottomPanelPanes,
            bottomPanelActiveInstanceId:
              portable.bottomPanelPanes[0]?.instanceId ?? null,
            viewLocations: portable.viewLocations,
            customLayoutPresets: portable.customPresets,
          },
          undefined,
          'hydrateWorkbenchLayout'
        )
      },

      toggleFocusMode: () =>
        set(
          state => ({ focusMode: !state.focusMode }),
          undefined,
          'toggleFocusMode'
        ),

      setFocusMode: enabled =>
        set({ focusMode: enabled }, undefined, 'setFocusMode'),

      setCanvasStyle: style => {
        set({ canvasStyle: style }, undefined, 'setCanvasStyle')
        persistFromState(get())
      },

      toggleCanvasStyle: () => {
        set(
          state => ({
            canvasStyle:
              state.canvasStyle === 'floating' ? 'flush' : 'floating',
          }),
          undefined,
          'toggleCanvasStyle'
        )
        persistFromState(get())
      },

      setAccentColor: accentColor => {
        document.documentElement.dataset.accent = accentColor
        set({ accentColor }, undefined, 'setAccentColor')
      },

      setUiDensity: uiDensity => {
        document.documentElement.dataset.density = uiDensity
        set({ uiDensity }, undefined, 'setUiDensity')
      },

      setSquareCornersPreference: squareCornersPreference =>
        set(
          state => {
            document.documentElement.classList.toggle(
              'square-corners',
              squareCornersPreference || state.windowFullscreen
            )
            return { squareCornersPreference }
          },
          undefined,
          'setSquareCornersPreference'
        ),

      setDeveloperMode: developerMode =>
        set({ developerMode }, undefined, 'setDeveloperMode'),

      setActivitySection: section => {
        set(
          {
            activitySection: section,
            focusMode: false,
            leftSidebarVisible: true,
          },
          undefined,
          'setActivitySection'
        )
        persistFromState(get())
      },

      toggleCommandPalette: () =>
        set(
          state => ({ commandPaletteOpen: !state.commandPaletteOpen }),
          undefined,
          'toggleCommandPalette'
        ),

      setCommandPaletteOpen: open =>
        set({ commandPaletteOpen: open }, undefined, 'setCommandPaletteOpen'),

      togglePreferences: () =>
        set(
          state => ({ preferencesOpen: !state.preferencesOpen }),
          undefined,
          'togglePreferences'
        ),

      setPreferencesOpen: (open, tab) =>
        set(
          state => ({
            preferencesOpen: open,
            preferencesTab: tab ?? state.preferencesTab,
          }),
          undefined,
          'setPreferencesOpen'
        ),

      setPreferencesTab: preferencesTab =>
        set({ preferencesTab }, undefined, 'setPreferencesTab'),

      openPreferences: (tab = 'general') =>
        set(
          { preferencesOpen: true, preferencesTab: tab },
          undefined,
          'openPreferences'
        ),

      setSquareCorners: (enabled: boolean) =>
        set(
          state => {
            document.documentElement.classList.toggle(
              'square-corners',
              enabled || state.squareCornersPreference
            )
            return { windowFullscreen: enabled }
          },
          undefined,
          'setSquareCorners'
        ),
    }),
    {
      name: 'ui-store',
    }
  )
)
