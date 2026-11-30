import {
  initialWorkbenchLayout,
  persistFromState,
  syncDomAccent,
  syncDomDensity,
  syncDomSquareCorners,
} from '../persistence'
import type { UIAppearanceSlice, UISliceCreator } from '../types'

export const createAppearanceSlice: UISliceCreator<UIAppearanceSlice> = (
  set,
  get
) => ({
  focusMode: false,
  canvasStyle: initialWorkbenchLayout.canvasStyle,
  accentColor: 'indigo',
  uiDensity: 'default',
  squareCornersPreference: false,
  windowFullscreen: false,
  developerMode: false,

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
        canvasStyle: state.canvasStyle === 'floating' ? 'flush' : 'floating',
      }),
      undefined,
      'toggleCanvasStyle'
    )
    persistFromState(get())
  },

  setAccentColor: accentColor => {
    syncDomAccent(accentColor)
    set({ accentColor }, undefined, 'setAccentColor')
  },

  setUiDensity: uiDensity => {
    syncDomDensity(uiDensity)
    set({ uiDensity }, undefined, 'setUiDensity')
  },

  setSquareCornersPreference: squareCornersPreference =>
    set(
      state => {
        syncDomSquareCorners(squareCornersPreference || state.windowFullscreen)
        return { squareCornersPreference }
      },
      undefined,
      'setSquareCornersPreference'
    ),

  setDeveloperMode: developerMode =>
    set({ developerMode }, undefined, 'setDeveloperMode'),

  setSquareCorners: (enabled: boolean) =>
    set(
      state => {
        syncDomSquareCorners(enabled || state.squareCornersPreference)
        return { windowFullscreen: enabled }
      },
      undefined,
      'setSquareCorners'
    ),

  hydrateAppearanceFromPreferences: batch => {
    if (batch.accentColor) syncDomAccent(batch.accentColor)
    if (batch.uiDensity) syncDomDensity(batch.uiDensity)
    set(
      state => {
        const nextSquare =
          batch.squareCorners !== undefined
            ? batch.squareCorners
            : state.squareCornersPreference
        if (batch.squareCorners !== undefined) {
          syncDomSquareCorners(nextSquare || state.windowFullscreen)
        }
        return {
          canvasStyle: batch.canvasStyle ?? state.canvasStyle,
          accentColor: batch.accentColor ?? state.accentColor,
          uiDensity: batch.uiDensity ?? state.uiDensity,
          squareCornersPreference: nextSquare,
          developerMode:
            batch.developerMode !== undefined
              ? batch.developerMode
              : state.developerMode,
        }
      },
      undefined,
      'hydrateAppearanceFromPreferences'
    )
  },
})
