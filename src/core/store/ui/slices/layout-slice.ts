import {
  BUILTIN_LAYOUT_PRESETS,
  DEFAULT_WORKBENCH_LAYOUT,
  findBuiltinLayoutPreset,
} from '@/core/layout/layout-presets'
import type {
  ActivityBarPosition,
  LeftNavMode,
  PrimarySideBarPosition,
  SavedLayoutPreset,
} from '@/core/plugin-api'
import { loadPortableWorkbenchLayout } from '@/core/services/layout-config'
import {
  cachedWorkbenchLayout,
  extractLayoutSnapshot,
  initialWorkbenchLayout,
  persistFromState,
} from '../persistence'
import type { UILayoutSlice, UISliceCreator } from '../types'

export const createLayoutSlice: UISliceCreator<UILayoutSlice> = (set, get) => ({
  leftSidebarVisible: initialWorkbenchLayout.leftSidebarVisible,
  leftNavMode: initialWorkbenchLayout.leftNavMode,
  rightSidebarVisible: initialWorkbenchLayout.rightSidebarVisible,
  bottomPanelVisible: initialWorkbenchLayout.bottomPanelVisible,
  activityBarPosition: initialWorkbenchLayout.activityBarPosition,
  primarySideBarPosition: initialWorkbenchLayout.primarySideBarPosition,
  statusBarVisible: initialWorkbenchLayout.statusBarVisible,
  commandCenterVisible: initialWorkbenchLayout.commandCenterVisible,
  activeLayoutPresetId: cachedWorkbenchLayout?.activePresetId ?? 'studio',
  customLayoutPresets: cachedWorkbenchLayout?.customPresets ?? [],
  layoutResetVersion: 0,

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
    const next = order[(order.indexOf(current) + 1) % order.length] ?? 'dual'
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
    const next = order[(order.indexOf(current) + 1) % order.length] ?? 'side'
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
        customLayoutPresets: [...state.customLayoutPresets, preset].slice(-20),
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
})
