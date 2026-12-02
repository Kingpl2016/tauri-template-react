import { Puzzle } from 'lucide-react'
import i18n from '@/core/i18n/config'
import { resolvePluginText } from '@/core/i18n'
import { BUILTIN_LAYOUT_PRESETS } from '@/core/layout/layout-presets'
import {
  type ResolvedContextMenuEntry,
  useUIStore,
} from '@/core/store/ui-store'
import type {
  Disposer,
  PluginActivityOptions,
  PluginApp,
  PluginContextMenuEntry,
  PluginLayoutController,
  PluginManifest,
  PluginMenuItemOptions,
  PluginPageHandle,
  PluginPageOptions,
  PluginPageTarget,
  PluginSlotOptions,
  PluginStatusBarMenuOptions,
  PluginView,
  PluginWindowHandle,
  PluginWindowOptions,
} from '@/core/plugin-api'
import { usePluginStore } from '../plugin-store'
import { assertPluginPermission } from '../rpc-bridge'
import {
  closePluginWindow,
  isPluginWindowOpen,
  openPluginWindow,
  togglePluginWindow,
} from '../window-actions'
import {
  createPluginPageHandles,
  toReactComponent,
  type PluginBridgeEnv,
} from './context-helpers'

function createLayoutController(env: PluginBridgeEnv): PluginLayoutController {
  const { pluginId, declared } = env
  const requireUi = () => assertPluginPermission(pluginId, declared, 'ui:slots')

  return {
    openLeftSidebar: () => {
      requireUi()
      useUIStore.getState().setLeftSidebarVisible(true)
    },
    closeLeftSidebar: () => {
      requireUi()
      useUIStore.getState().setLeftSidebarVisible(false)
    },
    setLeftNavMode: mode => {
      requireUi()
      useUIStore.getState().setLeftNavMode(mode)
    },
    openRightSidebar: () => {
      requireUi()
      useUIStore.getState().setRightSidebarVisible(true)
    },
    closeRightSidebar: () => {
      requireUi()
      useUIStore.getState().setRightSidebarVisible(false)
    },
    toggleRightPane: key => {
      requireUi()
      useUIStore.getState().toggleRightPaneByKey(key)
    },
    openBottomPanel: () => {
      requireUi()
      useUIStore.getState().setBottomPanelVisible(true)
    },
    closeBottomPanel: () => {
      requireUi()
      useUIStore.getState().setBottomPanelVisible(false)
    },
    toggleBottomPanel: () => {
      requireUi()
      useUIStore.getState().toggleBottomPanel()
    },
    setBottomPanelMaximized: maximized => {
      requireUi()
      useUIStore.getState().setBottomPanelMaximized(maximized)
    },
    setBottomPanelAlignment: alignment => {
      requireUi()
      useUIStore.getState().setBottomPanelAlignment(alignment)
    },
    setBottomPanelMode: mode => {
      requireUi()
      useUIStore.getState().setBottomPanelMode(mode)
    },
    setActivityBarPosition: position => {
      requireUi()
      useUIStore.getState().setActivityBarPosition(position)
    },
    setPrimarySideBarPosition: position => {
      requireUi()
      useUIStore.getState().setPrimarySideBarPosition(position)
    },
    setStatusBarVisible: visible => {
      requireUi()
      useUIStore.getState().setStatusBarVisible(visible)
    },
    setCommandCenterVisible: visible => {
      requireUi()
      useUIStore.getState().setCommandCenterVisible(visible)
    },
    setFocusMode: enabled => {
      requireUi()
      useUIStore.getState().setFocusMode(enabled)
    },
    setCanvasStyle: style => {
      requireUi()
      useUIStore.getState().setCanvasStyle(style)
    },
    setUiDensity: density => {
      requireUi()
      useUIStore.getState().setUiDensity(density)
    },
    setSquareCorners: enabled => {
      requireUi()
      useUIStore.getState().setSquareCornersPreference(enabled)
    },
    setTheme: theme => {
      requireUi()
      window.dispatchEvent(new CustomEvent('app:theme-set', { detail: theme }))
    },
    activatePage: (target, key) => {
      requireUi()
      usePluginStore.getState().setActivePageKey(target, key)
      if (target === 'right-sidebar') {
        useUIStore.getState().openRightPane(key)
      } else if (target === 'bottom-panel') {
        useUIStore.getState().openBottomPane(key)
      }
    },
    openRightPane: (key, options) => {
      requireUi()
      usePluginStore.getState().setActivePageKey('right-sidebar', key)
      return useUIStore.getState().openRightPane(key, options)
    },
    openBottomPane: (key, options) => {
      requireUi()
      usePluginStore.getState().setActivePageKey('bottom-panel', key)
      return useUIStore.getState().openBottomPane(key, options)
    },
    openFloatingPane: pageKey => {
      requireUi()
      useUIStore.getState().openFloatingPane(pageKey)
    },
    closeFloatingPane: pageKey => {
      requireUi()
      useUIStore.getState().closeFloatingPane(pageKey)
    },
    openWindow: key => {
      requireUi()
      openPluginWindow(key)
    },
    closeWindow: key => {
      requireUi()
      closePluginWindow(key)
    },
    toggleWindow: key => {
      requireUi()
      togglePluginWindow(key)
    },
    listWindows: () =>
      usePluginStore.getState().windows.map(item => ({
        key: item.key,
        pluginId: item.pluginId,
        title: item.title,
        open: isPluginWindowOpen(item.key),
      })),
    setRightDockMode: mode => {
      requireUi()
      useUIStore.getState().setRightDockMode(mode)
    },
    moveView: (pageKey, targetZone) => {
      requireUi()
      useUIStore.getState().moveViewToZone(pageKey, targetZone)
    },
    resetViewLocations: () => {
      requireUi()
      useUIStore.getState().resetViewLocations()
    },
    applyLayoutPreset: presetId => {
      requireUi()
      useUIStore.getState().applyLayoutPreset(presetId)
    },
    saveLayoutPreset: name => {
      requireUi()
      return useUIStore.getState().saveCustomLayoutPreset(name)
    },
    deleteLayoutPreset: id => {
      requireUi()
      useUIStore.getState().deleteCustomLayoutPreset(id)
    },
    listLayoutPresets: () => [
      ...BUILTIN_LAYOUT_PRESETS,
      ...useUIStore.getState().customLayoutPresets,
    ],
    resetLayout: () => {
      requireUi()
      useUIStore.getState().resetWorkbenchLayout()
    },
    listPages: target => {
      const store = usePluginStore.getState()
      const targets: PluginPageTarget[] = target
        ? [target]
        : ['main-content', 'right-sidebar', 'bottom-panel']
      return targets.flatMap(t =>
        store.pages[t].map(page => ({
          key: page.key,
          pluginId: page.pluginId,
          target: page.target,
          title: page.title,
          active: store.activePageKeys[t] === page.key,
        }))
      )
    },
    getState: () => {
      const ui = useUIStore.getState()
      const savedTheme = window.localStorage.getItem('ui-theme')
      const theme: 'light' | 'dark' | 'system' =
        savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system'
      return {
        leftSidebarVisible: ui.leftSidebarVisible,
        leftNavMode: ui.leftNavMode,
        rightSidebarVisible: ui.rightSidebarVisible,
        rightDockMode: ui.rightDockMode,
        bottomPanelVisible: ui.bottomPanelVisible,
        bottomPanelMaximized: ui.bottomPanelMaximized,
        bottomPanelAlignment: ui.bottomPanelAlignment,
        bottomPanelMode: ui.bottomPanelMode,
        activityBarPosition: ui.activityBarPosition,
        primarySideBarPosition: ui.primarySideBarPosition,
        statusBarVisible: ui.statusBarVisible,
        commandCenterVisible: ui.commandCenterVisible,
        activeLayoutPresetId: ui.activeLayoutPresetId,
        focusMode: ui.focusMode,
        canvasStyle: ui.canvasStyle,
        uiDensity: ui.uiDensity,
        squareCorners: ui.squareCornersPreference,
        activitySection: ui.activitySection,
        theme,
      }
    },
    subscribe: listener => {
      const unsubStore = useUIStore.subscribe(listener)
      window.addEventListener('app:theme-set', listener)
      return () => {
        unsubStore()
        window.removeEventListener('app:theme-set', listener)
      }
    },
  }
}

export function createUiBridge(
  env: PluginBridgeEnv,
  manifest: PluginManifest
): PluginApp['ui'] {
  const { pluginId, declared, runtime, nextKey, track } = env
  const layoutController = createLayoutController(env)

  const registerNamedPage = (
    target: PluginPageTarget,
    options: PluginPageOptions
  ): PluginPageHandle => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = options.id
      ? `${pluginId}:${options.id}`
      : nextKey(`page:${target}`)
    const component = toReactComponent(options.view, runtime, false)

    usePluginStore.getState().addPageContribution(
      {
        key,
        pluginId,
        target,
        title: options.title,
        titleKey: options.titleKey,
        icon: options.icon,
        component,
        order: options.order ?? 100,
        keepAlive: options.keepAlive ?? target === 'right-sidebar',
        allowMultiple: Boolean(options.allowMultiple),
        whenSelection: options.whenSelection,
        autoFocusOnSelection: Boolean(options.autoFocusOnSelection),
      },
      Boolean(options.activateOnMount)
    )

    const dispose = track(() => {
      usePluginStore.getState().removePageContribution(target, key)
    })

    return {
      key,
      activate: () => {
        layoutController.activatePage(target, key)
      },
      dispose,
    }
  }

  const registerWindow = (options: PluginWindowOptions): PluginWindowHandle => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = `${pluginId}:window:${options.id}`
    const component = toReactComponent(options.view, runtime, false)

    usePluginStore.getState().addWindowContribution({
      key,
      pluginId,
      title: options.title,
      titleKey: options.titleKey,
      icon: options.icon,
      component,
      defaultSize: options.defaultSize ?? { width: 560, height: 640 },
      minSize: options.minSize ?? { width: 320, height: 240 },
      placement: options.placement ?? 'center',
    })

    const dispose = track(() => {
      closePluginWindow(key)
      usePluginStore.getState().removeWindowContribution(key)
    })

    return {
      key,
      open: () => layoutController.openWindow(key),
      close: () => layoutController.closeWindow(key),
      toggle: () => layoutController.toggleWindow(key),
      isOpen: () => isPluginWindowOpen(key),
      dispose,
    }
  }

  const registerActivityItem = (options: PluginActivityOptions): Disposer => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = options.id
      ? `${pluginId}:activity:${options.id}`
      : nextKey('activity')
    const sectionId = `plugin:${key}` as const
    const sidebarComponent = options.sidebarView
      ? toReactComponent(options.sidebarView, runtime, false)
      : undefined

    const { mainHandle, inspectorHandle } = createPluginPageHandles({
      baseId: options.id ?? key,
      title: options.label,
      titleKey: options.labelKey,
      icon: options.icon,
      order: options.order,
      mainView: options.mainView,
      inspectorView: options.inspectorView,
      registerNamedPage,
    })

    usePluginStore.getState().addActivityContribution({
      key,
      pluginId,
      label: options.label,
      labelKey: options.labelKey,
      icon: options.icon,
      iconText: options.iconText,
      badge: options.badge,
      order: options.order ?? 100,
      sidebarComponent,
      onActivate: () => {
        if (sidebarComponent) {
          const ui = useUIStore.getState()
          if (ui.activitySection === sectionId && ui.leftSidebarVisible) {
            ui.setLeftSidebarVisible(false)
          } else {
            ui.setActivitySection(sectionId)
          }
        }
        mainHandle?.activate()
        inspectorHandle?.activate()
        options.onClick?.()
      },
    })

    return track(() => {
      usePluginStore.getState().removeActivityContribution(key)
      if (useUIStore.getState().activitySection === sectionId) {
        useUIStore.setState({ activitySection: 'workspace' })
      }
      mainHandle?.dispose()
      inspectorHandle?.dispose()
    })
  }

  const registerMenuItem = (options: PluginMenuItemOptions): Disposer => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const id = options.id ?? nextKey('menu-id')
    const key = `${pluginId}:menu:${id}`

    const { mainHandle, inspectorHandle } = createPluginPageHandles({
      baseId: id,
      title: options.label,
      titleKey: options.labelKey,
      icon: options.icon,
      order: options.order,
      mainView: options.mainView,
      inspectorView: options.inspectorView,
      registerNamedPage,
    })

    usePluginStore.getState().addMenuContribution({
      key,
      id,
      pluginId,
      label: options.label,
      labelKey: options.labelKey,
      group: options.group ?? manifest.name,
      groupKey: options.groupKey,
      parentId: options.parentId,
      icon: options.icon,
      badge: options.badge,
      order: options.order ?? 100,
      onActivate: () => {
        mainHandle?.activate()
        inspectorHandle?.activate()
        options.onSelect?.()
      },
    })

    return track(() => {
      usePluginStore.getState().removeMenuContribution(key)
      mainHandle?.dispose()
      inspectorHandle?.dispose()
    })
  }

  const registerSlotView = (
    slot: Parameters<PluginApp['ui']['slot']>[0],
    view: PluginView,
    forceMount: boolean,
    options?: PluginSlotOptions
  ): Disposer => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = options?.id ? `${pluginId}:${options.id}` : nextKey(slot)
    const order = options?.order ?? 100
    const component = toReactComponent(view, runtime, forceMount)

    usePluginStore.getState().addSlotContribution({
      key,
      pluginId,
      slot,
      component,
      order,
      label: options?.label,
      labelKey: options?.labelKey,
    })

    return track(() => {
      usePluginStore.getState().removeSlotContribution(slot, key)
    })
  }

  const showPluginContextMenu = (
    entries: PluginContextMenuEntry[],
    position: { x: number; y: number }
  ): void => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const resolved: ResolvedContextMenuEntry[] = entries.map(entry => {
      if ('type' in entry) {
        if (entry.type === 'separator') return entry
        return {
          type: 'label',
          label: resolvePluginText(
            i18n.t.bind(i18n),
            pluginId,
            entry.labelKey,
            entry.label
          ),
        }
      }
      return {
        id: `${pluginId}:ctx:${entry.id}`,
        label: resolvePluginText(
          i18n.t.bind(i18n),
          pluginId,
          entry.labelKey,
          entry.label
        ),
        icon: entry.icon,
        shortcut: entry.shortcut,
        checked: entry.checked,
        disabled: entry.disabled,
        danger: entry.danger,
        onSelect: entry.onSelect,
      }
    })
    useUIStore.getState().openContextMenu({
      x: position.x,
      y: position.y,
      entries: resolved,
    })
  }

  const registerStatusBarMenu = (
    options: PluginStatusBarMenuOptions
  ): Disposer => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = options.id
      ? `${pluginId}:statusbar-menu:${options.id}`
      : nextKey('statusbar-menu')

    usePluginStore.getState().addStatusBarMenuContribution({
      key,
      pluginId,
      label: options.label,
      labelKey: options.labelKey,
      icon: options.icon,
      shortcut: options.shortcut,
      order: options.order ?? 100,
      checked: options.checked,
      disabled: options.disabled,
      onSelect: options.onSelect,
    })

    return track(() => {
      usePluginStore.getState().removeStatusBarMenuContribution(key)
    })
  }

  return {
    slot: (name, view, options) => registerSlotView(name, view, false, options),
    mount: (name, mountFn, options) =>
      registerSlotView(name, mountFn, true, options),
    settings: (label, view, options) => {
      assertPluginPermission(pluginId, declared, 'ui:settings')
      const id = options?.id ? `${pluginId}:${options.id}` : nextKey('pref')
      const component = toReactComponent(view, runtime, false)

      usePluginStore.getState().addPreferencePane({
        id,
        pluginId,
        label,
        labelKey: options?.labelKey,
        icon: options?.icon ?? Puzzle,
        component,
        order: options?.order ?? 100,
      })

      return track(() => {
        usePluginStore.getState().removePreferencePane(id)
      })
    },
    activity: registerActivityItem,
    menu: registerMenuItem,
    page: registerNamedPage,
    window: registerWindow,
    showContextMenu: showPluginContextMenu,
    statusBarMenu: registerStatusBarMenu,
    layout: layoutController,
  }
}
