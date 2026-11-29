import { createElement } from 'react'
import type {
  PluginDefinition,
  PluginSetupFn,
  SlotName,
} from '@/core/plugin-api'
import { SandboxedIframeView } from './SandboxedIframeView'
import {
  buildPluginAssetUrl,
  handlePluginRpcRequest,
  type RpcRequestPayload,
} from './rpc-bridge'
import type { PluginRecord } from './plugin-store'

function normalizeLoadedModule(
  exported: unknown,
  pluginId: string
): PluginDefinition {
  if (typeof exported === 'function') {
    return { setup: exported as PluginSetupFn }
  }
  if (
    exported &&
    typeof exported === 'object' &&
    'setup' in exported &&
    typeof (exported as PluginDefinition).setup === 'function'
  ) {
    return exported as PluginDefinition
  }
  throw new Error(
    `Plugin "${pluginId}" entry must default-export a setup function or { setup(app) } object`
  )
}

/**
 * Loads an external zero-build ESM plugin via `plugin://` custom protocol.
 */
export async function loadExternalEsmDefinition(
  record: PluginRecord
): Promise<PluginDefinition> {
  const entry = record.entry ?? record.manifest.entry ?? 'index.js'
  const url = `${buildPluginAssetUrl(record.manifest.id, entry)}?t=${Date.now()}`
  const mod = (await import(/* @vite-ignore */ url)) as { default?: unknown }
  return normalizeLoadedModule(mod.default ?? mod, record.manifest.id)
}

/**
 * Wraps an `index.html` external plugin inside a sandboxed iframe view.
 */
export function createIframeDefinition(record: PluginRecord): PluginDefinition {
  const pluginId = record.manifest.id
  const entry = record.entry ?? record.manifest.entry ?? 'index.html'
  const targetSlot: SlotName = record.manifest.slot ?? 'main-content'
  const permissions = record.manifest.permissions

  return {
    id: pluginId,
    name: record.manifest.name,
    version: record.manifest.version,
    setup(app) {
      app.ui.slot(
        targetSlot,
        function PluginIframeSlot() {
          return createElement(SandboxedIframeView, {
            pluginId,
            entry,
            permissions,
          })
        },
        { id: 'iframe-view' }
      )
    },
  }
}

/**
 * Loads a headless `.worker.js` plugin into an isolated Web Worker with RPC bridge.
 */
export async function createWorkerDefinition(
  record: PluginRecord
): Promise<PluginDefinition> {
  const pluginId = record.manifest.id
  const entry = record.entry ?? record.manifest.entry ?? 'index.worker.js'
  const permissions = record.manifest.permissions
  const url = `${buildPluginAssetUrl(pluginId, entry)}?t=${Date.now()}`

  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(
      `Failed to fetch worker script (${response.status}): ${entry}`
    )
  }
  const source = await response.text()
  const blobUrl = URL.createObjectURL(
    new Blob([source], { type: 'application/javascript' })
  )

  return {
    id: pluginId,
    name: record.manifest.name,
    version: record.manifest.version,
    setup() {
      const worker = new Worker(blobUrl, { type: 'module' })

      worker.onmessage = async (event: MessageEvent) => {
        const payload = event.data as RpcRequestPayload | undefined
        if (!payload || payload.__bridgeType !== 'rpc-request') return
        try {
          const result = await handlePluginRpcRequest(
            pluginId,
            permissions,
            payload
          )
          worker.postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            result,
          })
        } catch (error) {
          worker.postMessage({
            __bridgeType: 'rpc-response',
            id: payload.id,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }

      return () => {
        worker.terminate()
        URL.revokeObjectURL(blobUrl)
      }
    },
  }
}
