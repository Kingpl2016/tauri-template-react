import { createElement } from 'react'
import { listen } from '@tauri-apps/api/event'
import { Puzzle } from 'lucide-react'
import i18n from '@/core/i18n/config'
import { registerCommands, unregisterCommands } from '@/core/commands/registry'
import type { AppCommand } from '@/core/commands/types'
import { logger } from '@/core/tauri/logger'
import { notify } from '@/core/tauri/notifications'
import { commands as tauriCommands } from '@/core/tauri/tauri-bindings'
import type {
  Disposer,
  PluginApp,
  PluginManifest,
  PluginMountFn,
  PluginReactComponent,
  PluginRuntimeType,
  PluginView,
} from '@/core/plugin-api'
import { NativeMountHost } from './NativeMountHost'
import { pluginEventBus } from './event-bus'
import { usePluginStore } from './plugin-store'
import { assertPluginPermission } from './rpc-bridge'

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
    },

    commands: {
      add: (id, label, run, options) => {
        assertPluginPermission(pluginId, declared, 'commands:register')
        const cmd: AppCommand = {
          id,
          labelKey: id,
          label,
          description: options?.description,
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
      add: (lng, resources, ns = 'translation') => {
        i18n.addResourceBundle(lng, ns, resources, true, true)
        return track(() => {
          if (ns !== 'translation') {
            i18n.removeResourceBundle(lng, ns)
          }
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
