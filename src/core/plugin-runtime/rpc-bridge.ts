import type { PluginPermission } from '@/core/plugin-api'
import { executeCommand } from '@/core/commands/registry'
import { useUIStore } from '@/core/store/ui-store'
import { notify } from '@/core/tauri/notifications'
import { commands } from '@/core/tauri/tauri-bindings'
import { pluginEventBus } from './event-bus'

const DEFAULT_PERMISSIONS: readonly PluginPermission[] = [
  'storage:local',
  'commands:register',
  'commands:execute',
  'notifications:send',
  'events:emit',
  'events:listen',
  'ui:slots',
  'ui:settings',
]

/**
 * Builds the `plugin://` entry URL compatible with both Windows WebView2 and macOS/Linux WebKit.
 */
export function buildPluginAssetUrl(
  pluginId: string,
  assetPath: string
): string {
  const cleanAsset = assetPath.replace(/^\/+/, '')
  const isWindows =
    typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent)
  const origin = isWindows ? 'http://plugin.localhost' : 'plugin://localhost'
  return `${origin}/${encodeURIComponent(pluginId)}/${cleanAsset}`
}

export function hasPluginPermission(
  declared: readonly PluginPermission[] | undefined,
  required: PluginPermission
): boolean {
  const effective =
    declared && declared.length > 0 ? declared : DEFAULT_PERMISSIONS
  return effective.includes(required)
}

export function assertPluginPermission(
  pluginId: string,
  declared: readonly PluginPermission[] | undefined,
  required: PluginPermission
): void {
  if (!hasPluginPermission(declared, required)) {
    throw new Error(
      `Plugin "${pluginId}" lacks required permission "${required}"`
    )
  }
}

export interface RpcRequestPayload {
  __bridgeType: 'rpc-request'
  instanceId?: string
  id: string
  method: string
  args?: unknown[]
}

/**
 * Dispatches sandboxed iframe / Worker RPC requests through permission checks.
 */
export async function handlePluginRpcRequest(
  pluginId: string,
  declaredPermissions: readonly PluginPermission[] | undefined,
  request: RpcRequestPayload
): Promise<unknown> {
  const args = request.args ?? []

  switch (request.method) {
    case 'toast': {
      assertPluginPermission(
        pluginId,
        declaredPermissions,
        'notifications:send'
      )
      const message = String(args[0] ?? '')
      const type =
        args[1] === 'success' || args[1] === 'error' ? args[1] : 'info'
      void notify(message, undefined, { type })
      return true
    }

    case 'storage.get': {
      assertPluginPermission(pluginId, declaredPermissions, 'storage:local')
      const key = String(args[0] ?? '')
      return commands.pluginStorageGet(pluginId, key)
    }

    case 'storage.set': {
      assertPluginPermission(pluginId, declaredPermissions, 'storage:local')
      const key = String(args[0] ?? '')
      await commands.pluginStorageSet(pluginId, key, (args[1] ?? null) as never)
      return true
    }

    case 'storage.remove': {
      assertPluginPermission(pluginId, declaredPermissions, 'storage:local')
      const key = String(args[0] ?? '')
      await commands.pluginStorageRemove(pluginId, key)
      return true
    }

    case 'events.emit': {
      assertPluginPermission(pluginId, declaredPermissions, 'events:emit')
      const eventName = String(args[0] ?? '')
      pluginEventBus.emit(eventName, args[1])
      return true
    }

    case 'commands.execute': {
      assertPluginPermission(pluginId, declaredPermissions, 'commands:execute')
      const commandId = String(args[0] ?? '')
      const result = await executeCommand(commandId, {
        openPreferences: () => useUIStore.getState().togglePreferences(),
        showToast: (msg, type = 'info') =>
          void notify(msg, undefined, { type }),
      })
      if (!result.success) {
        throw new Error(result.error ?? 'Command execution failed')
      }
      return true
    }

    default:
      throw new Error(`Unsupported RPC method: ${request.method}`)
  }
}
