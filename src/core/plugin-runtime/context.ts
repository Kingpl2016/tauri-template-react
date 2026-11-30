import { logger } from '@/core/tauri/logger'
import { notify } from '@/core/tauri/notifications'
import type {
  Disposer,
  PluginApp,
  PluginManifest,
  PluginRuntimeType,
} from '@/core/plugin-api'
import { assertPluginPermission } from './rpc-bridge'
import {
  createCommandAndIoBridges,
  createStateAndServiceBridges,
} from './context/capability-bridges'
import type { PluginBridgeEnv } from './context/context-helpers'
import { createUiBridge } from './context/ui-bridge'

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

  const env: PluginBridgeEnv = {
    pluginId,
    declared,
    runtime,
    nextKey: prefix => `${pluginId}:${prefix}:${++seq}`,
    track: dispose => {
      let disposed = false
      const once: Disposer = () => {
        if (disposed) return
        disposed = true
        dispose()
      }
      disposers.push(once)
      return once
    },
  }

  return {
    id: pluginId,
    manifest,
    ui: createUiBridge(env, manifest),
    ...createStateAndServiceBridges(env),
    ...createCommandAndIoBridges(env, manifest),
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
