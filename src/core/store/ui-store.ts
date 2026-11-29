import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

export type CanvasStyle = 'floating' | 'flush'
export type ActivitySection =
  'workspace' | 'plugins' | 'shortcuts' | `plugin:${string}`

const CANVAS_STYLE_STORAGE_KEY = 'app.canvasStyle'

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

interface UIState {
  leftSidebarVisible: boolean
  rightSidebarVisible: boolean
  focusMode: boolean
  canvasStyle: CanvasStyle
  activitySection: ActivitySection
  commandPaletteOpen: boolean
  preferencesOpen: boolean

  toggleLeftSidebar: () => void
  setLeftSidebarVisible: (visible: boolean) => void
  toggleRightSidebar: () => void
  setRightSidebarVisible: (visible: boolean) => void
  toggleFocusMode: () => void
  setFocusMode: (enabled: boolean) => void
  setCanvasStyle: (style: CanvasStyle) => void
  toggleCanvasStyle: () => void
  setActivitySection: (section: ActivitySection) => void
  toggleCommandPalette: () => void
  setCommandPaletteOpen: (open: boolean) => void
  togglePreferences: () => void
  setPreferencesOpen: (open: boolean) => void
  setSquareCorners: (enabled: boolean) => void
}

export const useUIStore = create<UIState>()(
  devtools(
    set => ({
      leftSidebarVisible: true,
      rightSidebarVisible: false,
      focusMode: false,
      canvasStyle: readInitialCanvasStyle(),
      activitySection: 'workspace',
      commandPaletteOpen: false,
      preferencesOpen: false,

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

      setPreferencesOpen: open =>
        set({ preferencesOpen: open }, undefined, 'setPreferencesOpen'),

      setSquareCorners: (enabled: boolean) => {
        document.documentElement.classList.toggle('square-corners', enabled)
      },
    }),
    {
      name: 'ui-store',
    }
  )
)
