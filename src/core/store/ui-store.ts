import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { RightDockMode } from '@/core/plugin-api'

export type CanvasStyle = 'floating' | 'flush'
export type AccentColor =
  'indigo' | 'emerald' | 'violet' | 'amber' | 'rose' | 'slate'
export type UIDensity = 'compact' | 'default' | 'comfortable'
export type ActivitySection = 'workspace' | 'plugins' | `plugin:${string}`

export interface RightDockPaneInstance {
  instanceId: string
  pageKey: string
  collapsed?: boolean
}

export const BUILTIN_INSPECTOR_PAGE_KEY = 'builtin:inspector'
export const MAX_RIGHT_SPLIT_PANES = 3

const CANVAS_STYLE_STORAGE_KEY = 'app.canvasStyle'
const RIGHT_DOCK_MODE_STORAGE_KEY = 'app.rightDockMode'
const RIGHT_DOCK_PANES_STORAGE_KEY = 'app.rightDockPanes'
const RIGHT_DOCK_RAIL_STORAGE_KEY = 'app.rightDockRailVisible'

let paneInstanceSeq = 0
function nextPaneInstanceId(): string {
  paneInstanceSeq += 1
  return `pane-${paneInstanceSeq}-${Date.now().toString(36)}`
}

function readInitialCanvasStyle(): CanvasStyle {
  try {
    const saved = window.localStorage.getItem(CANVAS_STYLE_STORAGE_KEY)
    return saved === 'flush' ? 'flush' : 'floating'
  } catch {
    return 'floating'
  }
}

function persistCanvasStyle(style: CanvasStyle): void {
  try {
    window.localStorage.setItem(CANVAS_STYLE_STORAGE_KEY, style)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function readInitialRightDockMode(): RightDockMode {
  try {
    const saved = window.localStorage.getItem(RIGHT_DOCK_MODE_STORAGE_KEY)
    if (saved === 'split' || saved === 'stack' || saved === 'tabs') {
      return saved
    }
    return 'tabs'
  } catch {
    return 'tabs'
  }
}

function persistRightDockMode(mode: RightDockMode): void {
  try {
    window.localStorage.setItem(RIGHT_DOCK_MODE_STORAGE_KEY, mode)
  } catch {
    // Ignore storage errors
  }
}

function readInitialRightDockPanes(): RightDockPaneInstance[] {
  try {
    const raw = window.localStorage.getItem(RIGHT_DOCK_PANES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is RightDockPaneInstance =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as RightDockPaneInstance).instanceId === 'string' &&
          typeof (item as RightDockPaneInstance).pageKey === 'string'
      )
      .slice(0, MAX_RIGHT_SPLIT_PANES)
  } catch {
    return []
  }
}

function persistRightDockPanes(panes: readonly RightDockPaneInstance[]): void {
  try {
    window.localStorage.setItem(
      RIGHT_DOCK_PANES_STORAGE_KEY,
      JSON.stringify(panes)
    )
  } catch {
    // Ignore storage errors
  }
}

function readInitialRightDockRailVisible(): boolean {
  try {
    const saved = window.localStorage.getItem(RIGHT_DOCK_RAIL_STORAGE_KEY)
    if (saved === 'false') return false
    return true
  } catch {
    return true
  }
}

function persistRightDockRailVisible(visible: boolean): void {
  try {
    window.localStorage.setItem(
      RIGHT_DOCK_RAIL_STORAGE_KEY,
      visible ? 'true' : 'false'
    )
  } catch {
    // Ignore storage errors
  }
}

interface UIState {
  leftSidebarVisible: boolean
  rightSidebarVisible: boolean
  rightDockMode: RightDockMode
  rightDockPanes: RightDockPaneInstance[]
  rightDockActiveInstanceId: string | null
  rightDockRailVisible: boolean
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

  toggleLeftSidebar: () => void
  setLeftSidebarVisible: (visible: boolean) => void
  toggleRightSidebar: () => void
  setRightSidebarVisible: (visible: boolean) => void
  setRightDockMode: (mode: RightDockMode) => void
  openRightPane: (
    pageKey: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => string
  closeRightPane: (instanceId: string) => void
  setRightDockActiveInstance: (instanceId: string) => void
  toggleRightPaneCollapsed: (instanceId: string) => void
  reorderRightPane: (instanceId: string, direction: 'up' | 'down') => void
  replaceRightPanePage: (instanceId: string, pageKey: string) => void
  pruneRightDockPanes: (validPageKeys: readonly string[]) => void
  setRightDockRailVisible: (visible: boolean) => void
  toggleRightDockRail: () => void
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

const initialRightDockPanes = readInitialRightDockPanes()

export const useUIStore = create<UIState>()(
  devtools(
    set => ({
      leftSidebarVisible: true,
      rightSidebarVisible: false,
      rightDockMode: readInitialRightDockMode(),
      rightDockPanes: initialRightDockPanes,
      rightDockActiveInstanceId: initialRightDockPanes[0]?.instanceId ?? null,
      rightDockRailVisible: readInitialRightDockRailVisible(),
      focusMode: false,
      canvasStyle: readInitialCanvasStyle(),
      accentColor: 'indigo',
      uiDensity: 'default',
      squareCornersPreference: false,
      windowFullscreen: false,
      developerMode: false,
      activitySection: 'workspace',
      commandPaletteOpen: false,
      preferencesOpen: false,
      preferencesTab: 'general',

      toggleLeftSidebar: () =>
        set(
          state =>
            state.focusMode
              ? { focusMode: false, leftSidebarVisible: true }
              : { leftSidebarVisible: !state.leftSidebarVisible },
          undefined,
          'toggleLeftSidebar'
        ),

      setLeftSidebarVisible: visible =>
        set(
          state => ({
            leftSidebarVisible: visible,
            focusMode: visible ? false : state.focusMode,
          }),
          undefined,
          'setLeftSidebarVisible'
        ),

      toggleRightSidebar: () =>
        set(
          state =>
            state.focusMode
              ? { focusMode: false, rightSidebarVisible: true }
              : { rightSidebarVisible: !state.rightSidebarVisible },
          undefined,
          'toggleRightSidebar'
        ),

      setRightSidebarVisible: visible =>
        set(
          state => ({
            rightSidebarVisible: visible,
            focusMode: visible ? false : state.focusMode,
          }),
          undefined,
          'setRightSidebarVisible'
        ),

      setRightDockMode: mode => {
        persistRightDockMode(mode)
        set({ rightDockMode: mode }, undefined, 'setRightDockMode')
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
                if (nextPanes !== state.rightDockPanes) {
                  persistRightDockPanes(nextPanes)
                }
                const nextMode: RightDockMode =
                  wantSplit && state.rightDockMode === 'tabs'
                    ? 'split'
                    : state.rightDockMode
                if (nextMode !== state.rightDockMode) {
                  persistRightDockMode(nextMode)
                }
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
              // Drop the oldest non-active pane so split/tabs stay bounded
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

            persistRightDockPanes(nextPanes)
            if (nextMode !== state.rightDockMode) {
              persistRightDockMode(nextMode)
            }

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
        return resolvedId
      },

      closeRightPane: instanceId =>
        set(
          state => {
            const nextPanes = state.rightDockPanes.filter(
              pane => pane.instanceId !== instanceId
            )
            persistRightDockPanes(nextPanes)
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
        ),

      setRightDockActiveInstance: instanceId =>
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
        ),

      toggleRightPaneCollapsed: instanceId =>
        set(
          state => {
            const nextPanes = state.rightDockPanes.map(pane =>
              pane.instanceId === instanceId
                ? { ...pane, collapsed: !pane.collapsed }
                : pane
            )
            persistRightDockPanes(nextPanes)
            return { rightDockPanes: nextPanes }
          },
          undefined,
          'toggleRightPaneCollapsed'
        ),

      reorderRightPane: (instanceId, direction) =>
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
            persistRightDockPanes(nextPanes)
            return { rightDockPanes: nextPanes }
          },
          undefined,
          'reorderRightPane'
        ),

      replaceRightPanePage: (instanceId, pageKey) =>
        set(
          state => {
            const nextPanes = state.rightDockPanes.map(pane =>
              pane.instanceId === instanceId
                ? { ...pane, pageKey, collapsed: false }
                : pane
            )
            persistRightDockPanes(nextPanes)
            return { rightDockPanes: nextPanes }
          },
          undefined,
          'replaceRightPanePage'
        ),

      pruneRightDockPanes: validPageKeys =>
        set(
          state => {
            const validSet = new Set(validPageKeys)
            const nextPanes = state.rightDockPanes.filter(pane =>
              validSet.has(pane.pageKey)
            )
            if (nextPanes.length === state.rightDockPanes.length) {
              return state
            }
            persistRightDockPanes(nextPanes)
            const nextActive = nextPanes.some(
              p => p.instanceId === state.rightDockActiveInstanceId
            )
              ? state.rightDockActiveInstanceId
              : (nextPanes[0]?.instanceId ?? null)
            return {
              rightDockPanes: nextPanes,
              rightDockActiveInstanceId: nextActive,
            }
          },
          undefined,
          'pruneRightDockPanes'
        ),

      setRightDockRailVisible: visible => {
        persistRightDockRailVisible(visible)
        set(
          { rightDockRailVisible: visible },
          undefined,
          'setRightDockRailVisible'
        )
      },

      toggleRightDockRail: () =>
        set(
          state => {
            const next = !state.rightDockRailVisible
            persistRightDockRailVisible(next)
            return { rightDockRailVisible: next }
          },
          undefined,
          'toggleRightDockRail'
        ),

      toggleFocusMode: () =>
        set(
          state => ({ focusMode: !state.focusMode }),
          undefined,
          'toggleFocusMode'
        ),

      setFocusMode: enabled =>
        set({ focusMode: enabled }, undefined, 'setFocusMode'),

      setCanvasStyle: style => {
        persistCanvasStyle(style)
        set({ canvasStyle: style }, undefined, 'setCanvasStyle')
      },

      toggleCanvasStyle: () =>
        set(
          state => {
            const next: CanvasStyle =
              state.canvasStyle === 'floating' ? 'flush' : 'floating'
            persistCanvasStyle(next)
            return { canvasStyle: next }
          },
          undefined,
          'toggleCanvasStyle'
        ),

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

      setActivitySection: section =>
        set(
          {
            activitySection: section,
            focusMode: false,
            leftSidebarVisible: true,
          },
          undefined,
          'setActivitySection'
        ),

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
