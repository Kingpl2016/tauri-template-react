import type {
  BottomPanelMode,
  DockZone,
  RightDockMode,
} from '@/core/plugin-api'
import {
  closeDockPaneState,
  openDockPaneState,
  reorderDockPaneState,
  replaceDockPanePageState,
} from '../dock-helpers'
import {
  cachedWorkbenchLayout,
  initialWorkbenchLayout,
  persistFromState,
} from '../persistence'
import type { UIDockSlice, UISliceCreator } from '../types'

export const MAX_RIGHT_SPLIT_PANES = 4
export const MAX_BOTTOM_SPLIT_PANES = 3

const initialRightDockPanes = cachedWorkbenchLayout?.rightDockPanes ?? []
const initialBottomPanelPanes = cachedWorkbenchLayout?.bottomPanelPanes ?? []

export const createDockSlice: UISliceCreator<UIDockSlice> = (set, get) => ({
  rightDockMode: initialWorkbenchLayout.rightDockMode,
  rightDockPanes: initialRightDockPanes,
  rightDockActiveInstanceId: initialRightDockPanes[0]?.instanceId ?? null,
  bottomPanelMaximized: false,
  bottomPanelAlignment: initialWorkbenchLayout.bottomPanelAlignment,
  bottomPanelMode: initialWorkbenchLayout.bottomPanelMode,
  bottomPanelPanes: initialBottomPanelPanes,
  bottomPanelActiveInstanceId: initialBottomPanelPanes[0]?.instanceId ?? null,
  viewLocations: cachedWorkbenchLayout?.viewLocations ?? {},
  floatingModalPageKeys: [],

  setRightDockMode: mode => {
    set({ rightDockMode: mode }, undefined, 'setRightDockMode')
    persistFromState(get())
  },

  openRightPane: (pageKey, options) => {
    let resolvedId = ''
    set(
      state => {
        const next = openDockPaneState<RightDockMode>({
          panes: state.rightDockPanes,
          activeInstanceId: state.rightDockActiveInstanceId,
          mode: state.rightDockMode,
          pageKey,
          maxPanes: MAX_RIGHT_SPLIT_PANES,
          preserveInactiveOnDrop: true,
          options,
        })
        resolvedId = next.resolvedId
        return {
          rightDockPanes: next.panes,
          rightDockActiveInstanceId: next.activeInstanceId,
          rightDockMode: next.mode,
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
      const nextPanes = state.rightDockPanes.filter(p => p.pageKey !== pageKey)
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

    const shouldSplit =
      state.rightSidebarVisible && state.rightDockPanes.length > 0
    get().openRightPane(pageKey, { split: shouldSplit })
  },

  closeRightPane: instanceId => {
    set(
      state => {
        const next = closeDockPaneState(
          state.rightDockPanes,
          state.rightDockActiveInstanceId,
          instanceId
        )
        return {
          rightDockPanes: next.panes,
          rightDockActiveInstanceId: next.activeInstanceId,
          rightSidebarVisible:
            next.panes.length === 0 ? false : state.rightSidebarVisible,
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
    if (get().floatingModalPageKeys.includes(pageKey)) {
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
        if (
          state.rightDockActiveInstanceId === instanceId &&
          state.rightSidebarVisible &&
          !state.focusMode
        ) {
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
        const nextPanes = reorderDockPaneState(
          state.rightDockPanes,
          instanceId,
          direction
        )
        return nextPanes ? { rightDockPanes: nextPanes } : state
      },
      undefined,
      'reorderRightPane'
    )
    persistFromState(get())
  },

  replaceRightPanePage: (instanceId, pageKey) => {
    set(
      state => ({
        rightDockPanes: replaceDockPanePageState(
          state.rightDockPanes,
          instanceId,
          pageKey,
          true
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
        const nextRightPanes = state.rightDockPanes.filter(pane =>
          validSet.has(pane.pageKey)
        )
        const nextBottomPanes = state.bottomPanelPanes.filter(pane =>
          validSet.has(pane.pageKey)
        )
        const nextFloating = state.floatingModalPageKeys.filter(key =>
          validSet.has(key)
        )
        const nextLocations: Record<string, DockZone> = {}
        let locationsChanged = false
        for (const [key, zone] of Object.entries(state.viewLocations)) {
          if (validSet.has(key)) {
            nextLocations[key] = zone
          } else {
            locationsChanged = true
          }
        }

        if (
          nextRightPanes.length === state.rightDockPanes.length &&
          nextBottomPanes.length === state.bottomPanelPanes.length &&
          nextFloating.length === state.floatingModalPageKeys.length &&
          !locationsChanged
        ) {
          return state
        }

        const nextRightActive = nextRightPanes.some(
          p => p.instanceId === state.rightDockActiveInstanceId
        )
          ? state.rightDockActiveInstanceId
          : (nextRightPanes[0]?.instanceId ?? null)
        const nextBottomActive = nextBottomPanes.some(
          p => p.instanceId === state.bottomPanelActiveInstanceId
        )
          ? state.bottomPanelActiveInstanceId
          : (nextBottomPanes[0]?.instanceId ?? null)

        return {
          rightDockPanes: nextRightPanes,
          rightDockActiveInstanceId: nextRightActive,
          rightSidebarVisible:
            nextRightPanes.length > 0 ? state.rightSidebarVisible : false,
          bottomPanelPanes: nextBottomPanes,
          bottomPanelActiveInstanceId: nextBottomActive,
          bottomPanelVisible:
            nextBottomPanes.length > 0 ? state.bottomPanelVisible : false,
          floatingModalPageKeys: nextFloating,
          viewLocations: nextLocations,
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
        const next = openDockPaneState<BottomPanelMode>({
          panes: state.bottomPanelPanes,
          activeInstanceId: state.bottomPanelActiveInstanceId,
          mode: state.bottomPanelMode,
          pageKey,
          maxPanes: MAX_BOTTOM_SPLIT_PANES,
          options,
        })
        resolvedId = next.resolvedId
        return {
          bottomPanelPanes: next.panes,
          bottomPanelActiveInstanceId: next.activeInstanceId,
          bottomPanelMode: next.mode,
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
        const next = closeDockPaneState(
          state.bottomPanelPanes,
          state.bottomPanelActiveInstanceId,
          instanceId
        )
        return {
          bottomPanelPanes: next.panes,
          bottomPanelActiveInstanceId: next.activeInstanceId,
          bottomPanelVisible:
            next.panes.length === 0 ? false : state.bottomPanelVisible,
          bottomPanelMaximized:
            next.panes.length === 0 ? false : state.bottomPanelMaximized,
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
        if (!state.bottomPanelPanes.some(p => p.instanceId === instanceId)) {
          return state
        }
        if (
          state.bottomPanelActiveInstanceId === instanceId &&
          state.bottomPanelVisible &&
          !state.focusMode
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
        const nextPanes = reorderDockPaneState(
          state.bottomPanelPanes,
          instanceId,
          direction
        )
        return nextPanes ? { bottomPanelPanes: nextPanes } : state
      },
      undefined,
      'reorderBottomPane'
    )
    persistFromState(get())
  },

  replaceBottomPanePage: (instanceId, pageKey) => {
    set(
      state => ({
        bottomPanelPanes: replaceDockPanePageState(
          state.bottomPanelPanes,
          instanceId,
          pageKey
        ),
      }),
      undefined,
      'replaceBottomPanePage'
    )
    persistFromState(get())
  },

  moveViewToZone: (pageKey, targetZone) => {
    set(
      state => {
        const nextLocations: Record<string, DockZone> = {
          ...state.viewLocations,
          [pageKey]: targetZone,
        }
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
})
