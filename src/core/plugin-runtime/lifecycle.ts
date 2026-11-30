import { setLazyCommandActivator } from '@/core/commands/registry'
import { logger } from '@/core/tauri/logger'
import { commands } from '@/core/tauri/tauri-bindings'
import { useUIStore } from '@/core/store/ui-store'
import type {
  BuiltinPluginDescriptor,
  Disposer,
  PluginDefinition,
  PluginManifest,
  PluginPermission,
  PluginRuntimeType,
  SlotName,
} from '@/core/plugin-api'
import { createPluginApp } from './context'
import {
  createIframeDefinition,
  createWorkerDefinition,
  loadExternalEsmDefinition,
} from './loaders'
import { type PluginRecord, usePluginStore } from './plugin-store'
import { pluginStateChannel } from './state-channel'

const builtinLoaders = new Map<string, () => Promise<PluginDefinition>>()
const builtinDefinitions = new Map<string, PluginDefinition>()

function normalizeBuiltinRuntime(manifest: PluginManifest): PluginRuntimeType {
  return manifest.runtime ?? 'builtin'
}

function normalizeExternalRuntime(
  runtime: string,
  entry: string
): PluginRuntimeType {
  if (runtime === 'iframe' || runtime === 'worker' || runtime === 'esm') {
    return runtime
  }
  const lower = entry.toLowerCase()
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'iframe'
  if (lower.endsWith('.worker.js') || lower.endsWith('.worker.mjs')) {
    return 'worker'
  }
  return 'esm'
}

function shouldActivateOnStartup(manifest: PluginManifest): boolean {
  const hasCommandLazy = (manifest.lazy?.onCommand?.length ?? 0) > 0
  const hasSlotLazy = (manifest.lazy?.onSlot?.length ?? 0) > 0
  return !hasCommandLazy && !hasSlotLazy
}

async function resolveDefinition(
  record: PluginRecord
): Promise<PluginDefinition> {
  const id = record.manifest.id
  if (record.source === 'builtin') {
    const inline = builtinDefinitions.get(id)
    if (inline) return inline
    const loader = builtinLoaders.get(id)
    if (!loader) {
      throw new Error(`No builtin loader registered for "${id}"`)
    }
    return loader()
  }

  switch (record.runtime) {
    case 'iframe':
      return createIframeDefinition(record)
    case 'worker':
      return createWorkerDefinition(record)
    case 'esm':
    default:
      return loadExternalEsmDefinition(record)
  }
}

export async function activatePlugin(pluginId: string): Promise<void> {
  const store = usePluginStore.getState()
  const record = store.records[pluginId]
  if (!record) return
  if (
    record.status === 'active' ||
    record.status === 'activating' ||
    record.status === 'disabled'
  ) {
    return
  }

  store.setPluginStatus(pluginId, 'activating')
  const disposers: Disposer[] = []

  try {
    const definition = await resolveDefinition(record)
    const afterResolve = usePluginStore.getState().records[pluginId]
    if (!afterResolve || afterResolve.status !== 'activating') {
      return
    }

    const mergedManifest: PluginManifest = {
      ...afterResolve.manifest,
      permissions: definition.permissions ?? afterResolve.manifest.permissions,
      lazy: definition.lazy ?? afterResolve.manifest.lazy,
    }
    const app = createPluginApp(mergedManifest, afterResolve.runtime, disposers)
    const returnedDisposer = await definition.setup(app)
    if (typeof returnedDisposer === 'function') {
      disposers.push(returnedDisposer)
    }

    const afterSetup = usePluginStore.getState().records[pluginId]
    if (!afterSetup || afterSetup.status !== 'activating') {
      for (const dispose of [...disposers].reverse()) {
        try {
          dispose()
        } catch {
          // Ignore cleanup errors for cancelled activation
        }
      }
      return
    }

    usePluginStore.getState().setActivePlugin(pluginId, definition, disposers)
    logger.debug(`Plugin activated: ${pluginId}@${mergedManifest.version}`)
  } catch (error) {
    for (const dispose of disposers.reverse()) {
      try {
        dispose()
      } catch {
        // Ignore cleanup errors on failed setup
      }
    }
    const message = error instanceof Error ? error.message : String(error)
    usePluginStore.getState().setPluginStatus(pluginId, 'error', message)
    logger.error(`Failed to activate plugin "${pluginId}"`, { error })
  }
}

export async function deactivatePlugin(pluginId: string): Promise<void> {
  const store = usePluginStore.getState()
  const disposers = store.disposers[pluginId] ?? []
  const definition = store.definitions[pluginId]

  for (const dispose of [...disposers].reverse()) {
    try {
      dispose()
    } catch (error) {
      logger.warn(`Disposer threw for plugin "${pluginId}"`, { error })
    }
  }

  if (definition?.dispose) {
    try {
      await definition.dispose()
    } catch (error) {
      logger.warn(`Plugin "${pluginId}" dispose() threw`, { error })
    }
  }

  store.clearPluginRuntime(pluginId)
  pluginStateChannel.clearPrefix(`${pluginId}:`)
  const remainingPages = usePluginStore.getState().pages
  const validPageKeys = [
    ...remainingPages['right-sidebar'].map(p => p.key),
    ...remainingPages['bottom-panel'].map(p => p.key),
    'builtin:output',
  ]
  useUIStore.getState().pruneRightDockPanes(validPageKeys)
}

/**
 * Registers and immediately activates a direct `PluginDefinition` (useful in tests & imperative code).
 */
export async function registerPlugin(
  plugin: PluginDefinition & { id: string; name: string; version: string }
): Promise<void> {
  const existing = usePluginStore.getState().records[plugin.id]
  if (existing?.status === 'active') {
    return
  }

  const manifest: PluginManifest = {
    id: plugin.id,
    name: plugin.name,
    version: plugin.version,
    description: plugin.description,
    author: plugin.author,
    runtime: 'builtin',
    permissions: plugin.permissions,
    lazy: plugin.lazy,
  }

  builtinDefinitions.set(plugin.id, plugin)
  usePluginStore.getState().upsertRecord({
    manifest,
    source: 'builtin',
    runtime: 'builtin',
    status: 'discovered',
    readonly: true,
    crashCount: 0,
  })

  if (shouldActivateOnStartup(manifest)) {
    await activatePlugin(plugin.id)
    const updated = usePluginStore.getState().records[plugin.id]
    if (updated?.status === 'error') {
      throw new Error(
        updated.error ?? `Failed to register plugin "${plugin.id}"`
      )
    }
  }
}

export async function unregisterPlugin(pluginId: string): Promise<void> {
  const store = usePluginStore.getState()
  if (!store.records[pluginId]) return
  await deactivatePlugin(pluginId)
  builtinDefinitions.delete(pluginId)
  builtinLoaders.delete(pluginId)
  store.removeRecord(pluginId)
}

export async function activateForCommand(commandId: string): Promise<void> {
  const { records } = usePluginStore.getState()
  const matches = Object.values(records).filter(
    r =>
      r.status === 'discovered' &&
      r.manifest.lazy?.onCommand?.includes(commandId)
  )
  for (const record of matches) {
    await activatePlugin(record.manifest.id)
  }
}

export async function activateForSlot(slotName: SlotName): Promise<void> {
  const { records } = usePluginStore.getState()
  const matches = Object.values(records).filter(
    r =>
      r.status === 'discovered' && r.manifest.lazy?.onSlot?.includes(slotName)
  )
  for (const record of matches) {
    await activatePlugin(record.manifest.id)
  }
}

export async function refreshExternalPlugins(): Promise<void> {
  try {
    const appPaths = await commands.getAppPaths()
    usePluginStore.getState().setAppPaths(appPaths)

    const metas = await commands.listExternalPlugins()
    const metaIds = new Set(metas.map(m => m.manifest.id))
    const currentRecords = usePluginStore.getState().records

    // Clean up external plugins removed from disk
    for (const [id, record] of Object.entries(currentRecords)) {
      if (record.source === 'external' && !metaIds.has(id)) {
        await deactivatePlugin(id)
        usePluginStore.getState().removeRecord(id)
      }
    }

    for (const meta of metas) {
      const id = meta.manifest.id
      const existing = usePluginStore.getState().records[id]
      const runtime = normalizeExternalRuntime(meta.runtime, meta.entry)
      const manifest: PluginManifest = {
        id,
        name: meta.manifest.name,
        version: meta.manifest.version,
        nameI18n: meta.manifest.nameI18n ?? undefined,
        entry: meta.entry,
        slot: (meta.manifest.slot as SlotName | null) ?? undefined,
        description: meta.manifest.description ?? undefined,
        descriptionI18n: meta.manifest.descriptionI18n ?? undefined,
        author: meta.manifest.author ?? undefined,
        runtime,
        permissions:
          (meta.manifest.permissions as PluginPermission[] | null) ?? undefined,
        lazy: meta.manifest.lazy
          ? {
              onCommand: meta.manifest.lazy.onCommand,
              onSlot: meta.manifest.lazy.onSlot as SlotName[],
            }
          : undefined,
      }

      if (meta.loadError) {
        if (existing?.status === 'active') {
          await deactivatePlugin(id)
        }
        usePluginStore.getState().upsertRecord({
          manifest,
          source: 'external',
          runtime,
          status: 'error',
          readonly: meta.readonly,
          dirPath: meta.dirPath,
          entry: meta.entry,
          error: meta.loadError,
          crashCount: existing?.crashCount ?? 0,
        })
        continue
      }

      if (!meta.enabled) {
        if (existing?.status === 'active') {
          await deactivatePlugin(id)
        }
        usePluginStore.getState().upsertRecord({
          manifest,
          source: 'external',
          runtime,
          status: 'disabled',
          readonly: meta.readonly,
          dirPath: meta.dirPath,
          entry: meta.entry,
          crashCount: 0,
        })
        continue
      }

      if (existing?.status === 'active') {
        continue
      }

      usePluginStore.getState().upsertRecord({
        manifest,
        source: 'external',
        runtime,
        status: 'discovered',
        readonly: meta.readonly,
        dirPath: meta.dirPath,
        entry: meta.entry,
        crashCount: 0,
      })

      if (shouldActivateOnStartup(manifest)) {
        await activatePlugin(id)
      }
    }
  } catch (error) {
    logger.warn('Failed to refresh external plugins', { error })
  }
}

export async function initializePlugins(
  builtinDescriptors: readonly BuiltinPluginDescriptor[] = []
): Promise<void> {
  setLazyCommandActivator(activateForCommand)

  const startupIds: string[] = []
  for (const descriptor of builtinDescriptors) {
    const id = descriptor.manifest.id
    if (usePluginStore.getState().records[id]) continue

    builtinLoaders.set(id, descriptor.load)
    usePluginStore.getState().upsertRecord({
      manifest: descriptor.manifest,
      source: 'builtin',
      runtime: normalizeBuiltinRuntime(descriptor.manifest),
      status: 'discovered',
      readonly: true,
      crashCount: 0,
    })

    if (shouldActivateOnStartup(descriptor.manifest)) {
      startupIds.push(id)
    }
  }

  await Promise.all([
    Promise.all(startupIds.map(id => activatePlugin(id))),
    refreshExternalPlugins(),
  ])
}

export async function setPluginEnabled(
  pluginId: string,
  enabled: boolean
): Promise<void> {
  const record = usePluginStore.getState().records[pluginId]
  if (!record) return

  if (record.source === 'external') {
    await commands.setPluginEnabled(pluginId, enabled)
  }

  if (!enabled) {
    await deactivatePlugin(pluginId)
    usePluginStore.getState().setPluginStatus(pluginId, 'disabled')
  } else {
    usePluginStore.getState().resetPluginCrashes(pluginId)
    usePluginStore.getState().setPluginStatus(pluginId, 'discovered')
    await activatePlugin(pluginId)
  }
}

export async function reloadPlugin(pluginId: string): Promise<void> {
  const record = usePluginStore.getState().records[pluginId]
  if (!record) return

  await deactivatePlugin(pluginId)
  usePluginStore.getState().resetPluginCrashes(pluginId)

  if (record.source === 'external') {
    await refreshExternalPlugins()
  } else {
    usePluginStore.getState().setPluginStatus(pluginId, 'discovered')
    await activatePlugin(pluginId)
  }
}

export async function installExternalPlugin(sourceDir: string): Promise<void> {
  await commands.installExternalPlugin(sourceDir)
  await refreshExternalPlugins()
}

export async function uninstallExternalPlugin(pluginId: string): Promise<void> {
  await deactivatePlugin(pluginId)
  await commands.uninstallExternalPlugin(pluginId)
  usePluginStore.getState().removeRecord(pluginId)
}
