import { listen } from '@tauri-apps/api/event'
import i18n from '@/core/i18n/config'
import {
  executeCommand,
  getAllCommands,
  getCommandDescription,
  getCommandLabel,
  registerCommands,
  unregisterCommands,
} from '@/core/commands/registry'
import type { AppCommand } from '@/core/commands/types'
import { logger } from '@/core/tauri/logger'
import { commands as tauriCommands } from '@/core/tauri/tauri-bindings'
import type {
  PluginApp,
  PluginManifest,
  PluginServiceOptions,
} from '@/core/plugin-api'
import { pluginEventBus } from '../event-bus'
import { usePluginStore } from '../plugin-store'
import { assertPluginPermission } from '../rpc-bridge'
import { pluginServiceRegistry, pluginStateChannel } from '../state-channel'
import { buildCommandContext, type PluginBridgeEnv } from './context-helpers'

export function createStateAndServiceBridges(
  env: PluginBridgeEnv
): Pick<PluginApp, 'state' | 'services'> {
  const { pluginId, declared, track } = env
  const scopedStateKey = (key: string) => `${pluginId}:${key}`

  return {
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
  }
}

export function createCommandAndIoBridges(
  env: PluginBridgeEnv,
  manifest: PluginManifest
): Pick<
  PluginApp,
  'commands' | 'storage' | 'config' | 'skills' | 'plugins' | 'events' | 'i18n'
> {
  const { pluginId, declared, nextKey, track } = env

  return {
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
  }
}
