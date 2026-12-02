import type { UISliceCreator, UIContextMenuSlice } from '../types'

export const STATUSBAR_CONFIG_STORAGE_KEY = 'app.statusbar.v1'

interface StoredStatusBarConfig {
  languageVisible: boolean
  hintsVisible: boolean
  hiddenPluginKeys: string[]
}

function readStoredStatusBarConfig(): StoredStatusBarConfig {
  try {
    const raw = window.localStorage.getItem(STATUSBAR_CONFIG_STORAGE_KEY)
    if (!raw) {
      return {
        languageVisible: true,
        hintsVisible: true,
        hiddenPluginKeys: [],
      }
    }
    const parsed = JSON.parse(raw) as Partial<StoredStatusBarConfig>
    return {
      languageVisible:
        typeof parsed.languageVisible === 'boolean'
          ? parsed.languageVisible
          : true,
      hintsVisible:
        typeof parsed.hintsVisible === 'boolean' ? parsed.hintsVisible : true,
      hiddenPluginKeys: Array.isArray(parsed.hiddenPluginKeys)
        ? parsed.hiddenPluginKeys.filter(
            (k): k is string => typeof k === 'string'
          )
        : [],
    }
  } catch {
    return {
      languageVisible: true,
      hintsVisible: true,
      hiddenPluginKeys: [],
    }
  }
}

function writeStoredStatusBarConfig(next: StoredStatusBarConfig): void {
  try {
    window.localStorage.setItem(
      STATUSBAR_CONFIG_STORAGE_KEY,
      JSON.stringify(next)
    )
  } catch {
    // Ignore storage errors
  }
}

const initialStatusBar = readStoredStatusBarConfig()

export const createContextMenuSlice: UISliceCreator<UIContextMenuSlice> = (
  set,
  get
) => ({
  activeContextMenu: null,
  statusBarLanguageVisible: initialStatusBar.languageVisible,
  statusBarHintsVisible: initialStatusBar.hintsVisible,
  hiddenStatusBarPluginKeys: initialStatusBar.hiddenPluginKeys,

  openContextMenu: menu => {
    const prev = get().activeContextMenu
    prev?.onDismiss?.()
    set({ activeContextMenu: menu }, undefined, 'openContextMenu')
  },

  closeContextMenu: selectedId => {
    const current = get().activeContextMenu
    if (!current) return
    set({ activeContextMenu: null }, undefined, 'closeContextMenu')
    if (selectedId === undefined) {
      current.onDismiss?.()
    }
  },

  setStatusBarLanguageVisible: visible => {
    set(
      { statusBarLanguageVisible: visible },
      undefined,
      'setStatusBarLanguageVisible'
    )
    const state = get()
    writeStoredStatusBarConfig({
      languageVisible: state.statusBarLanguageVisible,
      hintsVisible: state.statusBarHintsVisible,
      hiddenPluginKeys: state.hiddenStatusBarPluginKeys,
    })
  },

  setStatusBarHintsVisible: visible => {
    set(
      { statusBarHintsVisible: visible },
      undefined,
      'setStatusBarHintsVisible'
    )
    const state = get()
    writeStoredStatusBarConfig({
      languageVisible: state.statusBarLanguageVisible,
      hintsVisible: state.statusBarHintsVisible,
      hiddenPluginKeys: state.hiddenStatusBarPluginKeys,
    })
  },

  toggleStatusBarPluginKey: key => {
    const current = get().hiddenStatusBarPluginKeys
    const next = current.includes(key)
      ? current.filter(item => item !== key)
      : [...current, key]
    set(
      { hiddenStatusBarPluginKeys: next },
      undefined,
      'toggleStatusBarPluginKey'
    )
    const state = get()
    writeStoredStatusBarConfig({
      languageVisible: state.statusBarLanguageVisible,
      hintsVisible: state.statusBarHintsVisible,
      hiddenPluginKeys: state.hiddenStatusBarPluginKeys,
    })
  },
})
