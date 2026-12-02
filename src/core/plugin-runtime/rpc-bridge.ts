import type { Disposer, PluginPermission } from '@/core/plugin-api'
import i18n from '@/core/i18n/config'
import {
  executeCommand,
  getAllCommands,
  getCommandDescription,
  getCommandLabel,
} from '@/core/commands/registry'
import { useUIStore } from '@/core/store/ui-store'
import { logger } from '@/core/tauri/logger'
import { notify } from '@/core/tauri/notifications'
import { commands } from '@/core/tauri/tauri-bindings'
import { pluginEventBus } from './event-bus'
import { pluginServiceRegistry, pluginStateChannel } from './state-channel'

const DEFAULT_PERMISSIONS: readonly PluginPermission[] = [
  'storage:local',
  'commands:register',
  'commands:execute',
  'notifications:send',
  'events:emit',
  'events:listen',
  'ui:slots',
  'ui:settings',
  'services:provide',
  'services:call',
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

    case 'commands.list': {
      assertPluginPermission(pluginId, declaredPermissions, 'commands:execute')
      const t = i18n.t.bind(i18n)
      return getAllCommands(
        {
          openPreferences: () => useUIStore.getState().togglePreferences(),
          showToast: (msg, type = 'info') =>
            void notify(msg, undefined, { type }),
        },
        '',
        t
      ).map(cmd => ({
        id: cmd.id,
        label: getCommandLabel(cmd, t),
        description: getCommandDescription(cmd, t) || undefined,
        group: cmd.group,
        shortcut: cmd.shortcut,
      }))
    }

    case 'logger.log': {
      const level = String(args[0] ?? 'info')
      const msg = `[plugin:${pluginId}] ${String(args[1] ?? '')}`
      const meta =
        args[2] && typeof args[2] === 'object'
          ? (args[2] as Record<string, unknown>)
          : undefined
      if (level === 'debug') logger.debug(msg, meta)
      else if (level === 'warn') logger.warn(msg, meta)
      else if (level === 'error') logger.error(msg, meta)
      else logger.info(msg, meta)
      return true
    }

    case 'state.get': {
      assertPluginPermission(pluginId, declaredPermissions, 'events:listen')
      const rawKey = String(args[0] ?? '')
      const scope = args[1] === 'shared' ? 'shared' : 'scoped'
      const fullKey = scope === 'shared' ? rawKey : `${pluginId}:${rawKey}`
      return pluginStateChannel.get(fullKey)
    }

    case 'state.set': {
      assertPluginPermission(pluginId, declaredPermissions, 'events:emit')
      const rawKey = String(args[0] ?? '')
      const scope = args[2] === 'shared' ? 'shared' : 'scoped'
      const fullKey = scope === 'shared' ? rawKey : `${pluginId}:${rawKey}`
      pluginStateChannel.set(fullKey, args[1])
      return true
    }

    case 'services.call': {
      assertPluginPermission(pluginId, declaredPermissions, 'services:call')
      const serviceName = String(args[0] ?? '')
      return pluginServiceRegistry.call(serviceName, args[1])
    }

    case 'ui.openLeftSidebar': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      useUIStore.getState().setLeftSidebarVisible(true)
      return true
    }

    case 'ui.closeLeftSidebar': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      useUIStore.getState().setLeftSidebarVisible(false)
      return true
    }

    case 'ui.openRightSidebar': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      useUIStore.getState().setRightSidebarVisible(true)
      return true
    }

    case 'ui.closeRightSidebar': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      useUIStore.getState().setRightSidebarVisible(false)
      return true
    }

    case 'ui.setFocusMode': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      useUIStore.getState().setFocusMode(Boolean(args[0]))
      return true
    }

    case 'ui.showContextMenu': {
      assertPluginPermission(pluginId, declaredPermissions, 'ui:slots')
      const rawItems = Array.isArray(args[0]) ? args[0] : []
      const rawPos =
        args[1] && typeof args[1] === 'object'
          ? (args[1] as { x?: unknown; y?: unknown })
          : {}
      let offsetX = 0
      let offsetY = 0
      if (request.instanceId && typeof document !== 'undefined') {
        const iframeEl = Array.from(
          document.querySelectorAll<HTMLIFrameElement>(
            'iframe[data-sandbox-instance]'
          )
        ).find(el => el.dataset.sandboxInstance === request.instanceId)
        const rect = iframeEl?.getBoundingClientRect()
        if (rect) {
          offsetX = rect.left
          offsetY = rect.top
        }
      }
      const x = (Number(rawPos.x) || 0) + offsetX
      const y = (Number(rawPos.y) || 0) + offsetY

      return new Promise<string | null>(resolve => {
        let settled = false
        const finish = (selected: string | null) => {
          if (settled) return
          settled = true
          resolve(selected)
        }
        const entries = rawItems
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) && typeof item === 'object'
          )
          .map(item => {
            if (item.type === 'separator') {
              return { type: 'separator' as const }
            }
            if (item.type === 'label') {
              return { type: 'label' as const, label: String(item.label ?? '') }
            }
            const id = String(item.id ?? '')
            return {
              id: `${pluginId}:rpc-ctx:${id}`,
              label: String(item.label ?? id),
              shortcut:
                typeof item.shortcut === 'string' ? item.shortcut : undefined,
              checked:
                typeof item.checked === 'boolean' ? item.checked : undefined,
              disabled: Boolean(item.disabled),
              danger: Boolean(item.danger),
              onSelect: () => finish(id),
            }
          })

        useUIStore.getState().openContextMenu({
          x,
          y,
          entries,
          onDismiss: () => finish(null),
        })
      })
    }

    case 'i18n.getLanguage': {
      return i18n.language
    }

    default:
      throw new Error(`Unsupported RPC method: ${request.method}`)
  }
}

export interface SandboxBridgeSession {
  handleMessage: (payload: RpcRequestPayload) => Promise<void>
  dispose: Disposer
}

/**
 * Shared bidirectional RPC + event/state subscription session for sandboxed iframe and Web Worker plugins.
 */
export function createSandboxBridgeSession(
  pluginId: string,
  declaredPermissions: readonly PluginPermission[] | undefined,
  postMessage: (message: unknown) => void
): SandboxBridgeSession {
  const subscribedEvents = new Set<string>()
  const subscribedStateMap = new Map<
    string,
    { rawKey: string; scope: 'scoped' | 'shared' }
  >()

  const unsubEvents = pluginEventBus.onAny((eventName, payload) => {
    if (!subscribedEvents.has(eventName)) return
    postMessage({
      __bridgeType: 'event-dispatch',
      eventName,
      payload,
    })
  })

  const unsubState = pluginStateChannel.onAnyChange((fullKey, value) => {
    const meta = subscribedStateMap.get(fullKey)
    if (!meta) return
    postMessage({
      __bridgeType: 'state-dispatch',
      key: meta.rawKey,
      scope: meta.scope,
      value,
    })
  })

  return {
    handleMessage: async payload => {
      const args = payload.args ?? []
      try {
        if (payload.method === 'events.subscribe') {
          assertPluginPermission(pluginId, declaredPermissions, 'events:listen')
          subscribedEvents.add(String(args[0] ?? ''))
          postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            result: true,
          })
          return
        }

        if (payload.method === 'events.unsubscribe') {
          subscribedEvents.delete(String(args[0] ?? ''))
          postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            result: true,
          })
          return
        }

        if (payload.method === 'state.subscribe') {
          assertPluginPermission(pluginId, declaredPermissions, 'events:listen')
          const rawKey = String(args[0] ?? '')
          const scope = args[1] === 'shared' ? 'shared' : 'scoped'
          const fullKey = scope === 'shared' ? rawKey : `${pluginId}:${rawKey}`
          subscribedStateMap.set(fullKey, { rawKey, scope })

          const current = pluginStateChannel.get(fullKey)
          if (current !== undefined) {
            postMessage({
              __bridgeType: 'state-dispatch',
              key: rawKey,
              scope,
              value: current,
            })
          }

          postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            result: true,
          })
          return
        }

        if (payload.method === 'state.unsubscribe') {
          const rawKey = String(args[0] ?? '')
          const scope = args[1] === 'shared' ? 'shared' : 'scoped'
          const fullKey = scope === 'shared' ? rawKey : `${pluginId}:${rawKey}`
          subscribedStateMap.delete(fullKey)
          postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            result: true,
          })
          return
        }

        const result = await handlePluginRpcRequest(
          pluginId,
          declaredPermissions,
          payload
        )
        postMessage({
          __bridgeType: 'rpc-response',
          id: payload.id,
          result,
        })
      } catch (error) {
        postMessage({
          __bridgeType: 'rpc-response',
          id: payload.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },

    dispose: () => {
      unsubEvents()
      unsubState()
      subscribedEvents.clear()
      subscribedStateMap.clear()
    },
  }
}
