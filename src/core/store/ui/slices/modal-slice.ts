import { persistFromState } from '../persistence'
import type { UIModalSlice, UISliceCreator } from '../types'

export const createModalSlice: UISliceCreator<UIModalSlice> = (set, get) => ({
  activitySection: 'workspace',
  commandPaletteOpen: false,
  preferencesOpen: false,
  preferencesTab: 'general',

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
})
