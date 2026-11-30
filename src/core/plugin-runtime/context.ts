import { createElement } from 'react'
import { listen } from '@tauri-apps/api/event'
import { Puzzle } from 'lucide-react'
import i18n from '@/core/i18n/config'
import {
  executeCommand,
  getAllCommands,
  getCommandDescription,
  getCommandLabel,
  registerCommands,
  unregisterCommands,
} from '@/core/commands/registry'
import type { AppCommand, CommandContext } from '@/core/commands/types'
import { logger } from '@/core/tauri/logger'
import { notify } from '@/core/tauri/notifications'
import { commands as tauriCommands } from '@/core/tauri/tauri-bindings'
import { BUILTIN_LAYOUT_PRESETS } from '@/core/layout/layout-presets'
import { useUIStore } from '@/core/store/ui-store'
import type {
  Disposer,
  PluginActivityOptions,
  PluginApp,
  PluginLayoutController,
  PluginManifest,
  PluginMenuItemOptions,
  PluginMountFn,
  PluginPageHandle,
  PluginPageOptions,
  PluginPageTarget,
  PluginReactComponent,
  PluginRuntimeType,
  PluginServiceOptions,
  PluginView,
} from '@/core/plugin-api'
import { NativeMountHost } from './NativeMountHost'
import { pluginEventBus } from './event-bus'
import { usePluginStore } from './plugin-store'
import { assertPluginPermission } from './rpc-bridge'
import { pluginServiceRegistry, pluginStateChannel } from './state-channel'

function isLikelyReactClass(view: unknown): boolean {
  return Boolean(
    typeof view === 'function' &&
    (view as { prototype?: { isReactComponent?: unknown } }).prototype
      ?.isReactComponent
  )
}

function toReactComponent(
  view: PluginView,
  runtime: PluginRuntimeType,
  forceMount: boolean
): PluginReactComponent {
  if (forceMount || (runtime === 'esm' && !isLikelyReactClass(view))) {
    const mountFn = view as PluginMountFn
    return function MountedPluginView() {
      return createElement(NativeMountHost, { mountFn })
    }
  }
  return view as PluginReactComponent
}

/**
 * Builds an isolated, permission-checked `PluginApp` facade for a plugin instance.
 * Every registered contribution is tracked in `disposers` for automatic cleanup on unload.
 */
export function createPluginApp(
  manifest: PluginManifest,
  runtime: PluginRuntimeType,
  disposers: Disposer[]
): PluginApp {
  const pluginId = manifest.id
  const declared = manifest.permissions
  let seq = 0
  const nextKey = (prefix: string) => `${pluginId}:${prefix}:${++seq}`

  const track = (dispose: Disposer): Disposer => {
    disposers.push(dispose)
    return dispose
  }

  const scopedStateKey = (key: string) => `${pluginId}:${key}`

  const buildCommandContext = (): CommandContext => ({
    openPreferences: () => useUIStore.getState().setPreferencesOpen(true),
    showToast: (message, type = 'info') => {
      void notify(message, undefined, { type })
    },
  })

  const layoutController: PluginLayoutController = {
    openLeftSidebar: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setLeftSidebarVisible(true)
    },
    closeLeftSidebar: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setLeftSidebarVisible(false)
    },
    setLeftNavMode: mode => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setLeftNavMode(mode)
    },
    openRightSidebar: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setRightSidebarVisible(true)
    },
    closeRightSidebar: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setRightSidebarVisible(false)
    },
    toggleRightPane: key => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().toggleRightPaneByKey(key)
    },
    openBottomPanel: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setBottomPanelVisible(true)
    },
    closeBottomPanel: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setBottomPanelVisible(false)
    },
    toggleBottomPanel: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().toggleBottomPanel()
    },
    setBottomPanelMaximized: maximized => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setBottomPanelMaximized(maximized)
    },
    setBottomPanelAlignment: alignment => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setBottomPanelAlignment(alignment)
    },
    setBottomPanelMode: mode => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setBottomPanelMode(mode)
    },
    setActivityBarPosition: position => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setActivityBarPosition(position)
    },
    setPrimarySideBarPosition: position => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setPrimarySideBarPosition(position)
    },
    setStatusBarVisible: visible => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setStatusBarVisible(visible)
    },
    setCommandCenterVisible: visible => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setCommandCenterVisible(visible)
    },
    setFocusMode: enabled => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setFocusMode(enabled)
    },
    setCanvasStyle: style => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setCanvasStyle(style)
    },
    setUiDensity: density => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setUiDensity(density)
    },
    setSquareCorners: enabled => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setSquareCornersPreference(enabled)
    },
    setTheme: theme => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      window.dispatchEvent(new CustomEvent('app:theme-set', { detail: theme }))
    },
    activatePage: (target, key) => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      usePluginStore.getState().setActivePageKey(target, key)
      if (target === 'right-sidebar') {
        useUIStore.getState().openRightPane(key)
      } else if (target === 'bottom-panel') {
        useUIStore.getState().openBottomPane(key)
      }
    },
    openRightPane: (key, options) => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      usePluginStore.getState().setActivePageKey('right-sidebar', key)
      return useUIStore.getState().openRightPane(key, options)
    },
    openBottomPane: (key, options) => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      usePluginStore.getState().setActivePageKey('bottom-panel', key)
      return useUIStore.getState().openBottomPane(key, options)
    },
    openFloatingPane: pageKey => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().openFloatingPane(pageKey)
    },
    closeFloatingPane: pageKey => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().closeFloatingPane(pageKey)
    },
    setRightDockMode: mode => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().setRightDockMode(mode)
    },
    moveView: (pageKey, targetZone) => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().moveViewToZone(pageKey, targetZone)
    },
    resetViewLocations: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().resetViewLocations()
    },
    applyLayoutPreset: presetId => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().applyLayoutPreset(presetId)
    },
    saveLayoutPreset: name => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      return useUIStore.getState().saveCustomLayoutPreset(name)
    },
    deleteLayoutPreset: id => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
      useUIStore.getState().deleteCustomLayoutPreset(id)
    },
    listLayoutPresets: () => [
      ...BUILTIN_LAYOUT_PRESETS,
      ...useUIStore.getState().customLayoutPresets,
    ],
    resetLayout: () => {
      assertPluginPermission(pluginId, declared, 'ui:slots')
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
  }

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

  const registerActivityItem = (options: PluginActivityOptions): Disposer => {
    assertPluginPermission(pluginId, declared, 'ui:slots')
    const key = options.id
      ? `${pluginId}:activity:${options.id}`
      : nextKey('activity')
    const sectionId = `plugin:${key}` as const
    const sidebarComponent = options.sidebarView
      ? toReactComponent(options.sidebarView, runtime, false)
      : undefined

    const mainHandle = options.mainView
      ? registerNamedPage('main-content', {
          id: `${options.id ?? key}:main`,
          title: options.label,
          titleKey: options.labelKey,
          icon: options.icon,
          view: options.mainView,
          order: options.order,
        })
      : null

    const inspectorHandle = options.inspectorView
      ? registerNamedPage('right-sidebar', {
          id: `${options.id ?? key}:inspector`,
          title: options.label,
          titleKey: options.labelKey,
          icon: options.icon,
          view: options.inspectorView,
          order: options.order,
        })
      : null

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
        if (mainHandle) {
          mainHandle.activate()
        }
        if (inspectorHandle) {
          inspectorHandle.activate()
        }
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

    const mainHandle = options.mainView
      ? registerNamedPage('main-content', {
          id: `${id}:main`,
          title: options.label,
          titleKey: options.labelKey,
          icon: options.icon,
          view: options.mainView,
          order: options.order,
        })
      : null

    const inspectorHandle = options.inspectorView
      ? registerNamedPage('right-sidebar', {
          id: `${id}:inspector`,
          title: options.label,
          titleKey: options.labelKey,
          icon: options.icon,
          view: options.inspectorView,
          order: options.order,
        })
      : null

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
        if (mainHandle) {
          mainHandle.activate()
        }
        if (inspectorHandle) {
          inspectorHandle.activate()
        }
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
    options?: { id?: string; order?: number }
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
    })

    return track(() => {
      usePluginStore.getState().removeSlotContribution(slot, key)
    })
  }

  return {
    id: pluginId,
    manifest,

    ui: {
      slot: (name, view, options) =>
        registerSlotView(name, view, false, options),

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

      layout: layoutController,
    },

    state: {
      get: <T = unknown>(key: string, defaultValue?: T) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        return pluginStateChannel.get<T>(scopedStateKey(key), defaultValue)
      },

      set: <T = unknown>(key: string, value: T) => {
        assertPluginPermission(pluginId, declared, 'events:emit')
        pluginStateChannel.set(scopedStateKey(key), value)
      },

      subscribe: <T = unknown>(
        key: string,
        handler: (value: T | undefined) => void,
        options?: { immediate?: boolean }
      ) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        return track(
          pluginStateChannel.subscribe<T>(scopedStateKey(key), handler, options)
        )
      },

      sharedGet: <T = unknown>(key: string, defaultValue?: T) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        return pluginStateChannel.get<T>(key, defaultValue)
      },

      sharedSet: <T = unknown>(key: string, value: T) => {
        assertPluginPermission(pluginId, declared, 'events:emit')
        pluginStateChannel.set(key, value)
      },

      sharedSubscribe: <T = unknown>(
        key: string,
        handler: (value: T | undefined) => void,
        options?: { immediate?: boolean }
      ) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        return track(pluginStateChannel.subscribe<T>(key, handler, options))
      },
    },

    services: {
      provide: <TArgs = unknown, TResult = unknown>(
        serviceName: string,
        handler: (args: TArgs) => TResult | Promise<TResult>,
        options?: PluginServiceOptions
      ) => {
        assertPluginPermission(pluginId, declared, 'services:provide')
        return track(
          pluginServiceRegistry.provide(
            pluginId,
            serviceName,
            handler as (args: unknown) => unknown | Promise<unknown>,
            options
          )
        )
      },

      call: <TArgs = unknown, TResult = unknown>(
        serviceName: string,
        args?: TArgs
      ) => {
        assertPluginPermission(pluginId, declared, 'services:call')
        return pluginServiceRegistry.call<TArgs, TResult>(serviceName, args)
      },

      list: () => {
        assertPluginPermission(pluginId, declared, 'services:call')
        return pluginServiceRegistry.list()
      },
    },

    commands: {
      add: (id, label, run, options) => {
        assertPluginPermission(pluginId, declared, 'commands:register')
        const cmd: AppCommand = {
          id,
          pluginId,
          labelKey: options?.labelKey ?? id,
          label,
          descriptionKey: options?.descriptionKey,
          description: options?.description,
          groupKey: options?.groupKey,
          group: options?.group ?? manifest.name,
          icon: options?.icon,
          shortcut: options?.shortcut,
          isAvailable: options?.isAvailable,
          execute: run,
        }
        registerCommands([cmd])

        let shortcutId: string | null = null
        if (options?.shortcut) {
          shortcutId = nextKey('shortcut')
          usePluginStore.getState().addShortcut({
            id: shortcutId,
            pluginId,
            combo: options.shortcut.toLowerCase().trim(),
            handler: ctx => {
              void run(ctx)
            },
            when: options.isAvailable,
            priority: 10,
          })
        }

        return track(() => {
          unregisterCommands([id])
          if (shortcutId) {
            usePluginStore.getState().removeShortcut(shortcutId)
          }
        })
      },

      addMany: cmds => {
        assertPluginPermission(pluginId, declared, 'commands:register')
        registerCommands(cmds)
        const ids = cmds.map(c => c.id)
        return track(() => {
          unregisterCommands(ids)
        })
      },

      list: () => {
        assertPluginPermission(pluginId, declared, 'commands:execute')
        const ctx = buildCommandContext()
        const t = i18n.t.bind(i18n)
        return getAllCommands(ctx, '', t).map(cmd => ({
          id: cmd.id,
          label: getCommandLabel(cmd, t),
          description: getCommandDescription(cmd, t) || undefined,
          group: cmd.group,
          shortcut: cmd.shortcut,
        }))
      },

      execute: async id => {
        assertPluginPermission(pluginId, declared, 'commands:execute')
        return executeCommand(id, buildCommandContext())
      },
    },

    storage: {
      get: async <T = unknown>(key: string, defaultValue?: T) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        const value = await tauriCommands.pluginStorageGet(pluginId, key)
        if (value === null || value === undefined) {
          return defaultValue !== undefined ? defaultValue : null
        }
        return value as T
      },

      set: async (key: string, value: unknown) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.pluginStorageSet(pluginId, key, value as never)
      },

      remove: async (key: string) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.pluginStorageRemove(pluginId, key)
      },
    },

    config: {
      get: async <T = unknown>(name: string, defaultValue?: T) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        const value = await tauriCommands.readConfigFile(name)
        if (value === null || value === undefined) {
          return defaultValue !== undefined ? defaultValue : null
        }
        return value as T
      },

      set: async (name: string, value: unknown) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.writeConfigFile(name, value as never)
      },

      openDir: async () => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.openConfigDir()
      },
    },

    skills: {
      list: async () => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        return tauriCommands.listSkills()
      },

      save: async (dirName: string, content: string) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        return tauriCommands.saveSkill(dirName, content)
      },

      remove: async (dirName: string) => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.deleteSkill(dirName)
      },

      openDir: async () => {
        assertPluginPermission(pluginId, declared, 'storage:local')
        await tauriCommands.openSkillsDir()
      },
    },

    plugins: {
      list: () => {
        const records = usePluginStore.getState().records
        return Object.values(records).map(record => ({
          id: record.manifest.id,
          name: record.manifest.name,
          version: record.manifest.version,
          status: record.status,
          source: record.source,
          description: record.manifest.description,
        }))
      },
    },

    events: {
      on: (eventName, handler) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        return track(pluginEventBus.on(eventName, handler))
      },

      emit: (eventName, payload) => {
        assertPluginPermission(pluginId, declared, 'events:emit')
        pluginEventBus.emit(eventName, payload)
      },

      onTauri: (eventName, handler) => {
        assertPluginPermission(pluginId, declared, 'events:listen')
        let active = true
        let unlisten: (() => void) | null = null

        listen(eventName, event => {
          if (active) {
            handler(event.payload as never)
          }
        })
          .then(fn => {
            if (!active) {
              fn()
            } else {
              unlisten = fn
            }
          })
          .catch(error => {
            logger.error(
              `Plugin "${pluginId}" failed to listen "${eventName}"`,
              { error }
            )
          })

        return track(() => {
          active = false
          if (unlisten) {
            unlisten()
            unlisten = null
          }
        })
      },
    },

    i18n: {
      add: (lng, resources, ns = pluginId) => {
        i18n.addResourceBundle(lng, ns, resources, true, true)
        return track(() => {
          if (ns !== 'translation') {
            i18n.removeResourceBundle(lng, ns)
          }
        })
      },
      addResources: (bundles, ns = pluginId) => {
        const addedLngs: string[] = []
        for (const [lng, resources] of Object.entries(bundles)) {
          i18n.addResourceBundle(lng, ns, resources, true, true)
          addedLngs.push(lng)
        }
        return track(() => {
          if (ns !== 'translation') {
            for (const lng of addedLngs) {
              i18n.removeResourceBundle(lng, ns)
            }
          }
        })
      },
      t: (key, options) =>
        String(
          i18n.t(key, {
            ns: [pluginId, 'translation'],
            ...(options ?? {}),
          })
        ),
      getLanguage: () => i18n.language,
      onLanguageChange: handler => {
        const listener = (lng: string) => handler(lng)
        i18n.on('languageChanged', listener)
        return track(() => {
          i18n.off('languageChanged', listener)
        })
      },
    },

    toast: (message, type = 'info') => {
      assertPluginPermission(pluginId, declared, 'notifications:send')
      void notify(message, undefined, { type })
    },

    logger: {
      debug: (message, meta) =>
        logger.debug(`[plugin:${pluginId}] ${message}`, meta),
      info: (message, meta) =>
        logger.info(`[plugin:${pluginId}] ${message}`, meta),
      warn: (message, meta) =>
        logger.warn(`[plugin:${pluginId}] ${message}`, meta),
      error: (message, meta) =>
        logger.error(`[plugin:${pluginId}] ${message}`, meta),
    },
  }
}
