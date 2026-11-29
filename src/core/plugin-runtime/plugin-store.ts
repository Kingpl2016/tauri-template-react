import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type {
  Disposer,
  PluginDefinition,
  PluginManifest,
  PluginRuntimeType,
  PreferencePaneContribution,
  ShortcutContribution,
  SlotContribution,
  SlotName,
} from '@/core/plugin-api'
import type { AppPathsInfo } from '@/core/tauri/tauri-bindings'

export const SLOT_NAMES: readonly SlotName[] = [
  'titlebar-left',
  'titlebar-right',
  'left-sidebar',
  'right-sidebar',
  'main-content',
  'statusbar-left',
  'statusbar-right',
  'overlays',
] as const

export const MAX_PLUGIN_CRASHES = 3

export type PluginStatus =
  'discovered' | 'activating' | 'active' | 'disabled' | 'error'

export type PluginSource = 'builtin' | 'external'

export interface PluginRecord {
  manifest: PluginManifest
  source: PluginSource
  runtime: PluginRuntimeType
  status: PluginStatus
  readonly: boolean
  dirPath?: string
  entry?: string
  error?: string
  crashCount: number
}

function createEmptySlots(): Record<SlotName, SlotContribution[]> {
  return {
    'titlebar-left': [],
    'titlebar-right': [],
    'left-sidebar': [],
    'right-sidebar': [],
    'main-content': [],
    'statusbar-left': [],
    'statusbar-right': [],
    overlays: [],
  }
}

function stripPluginContributions(
  state: PluginState,
  pluginId: string
): Pick<PluginState, 'slots' | 'preferencePanes' | 'shortcuts'> {
  const nextSlots = { ...state.slots }
  for (const slotName of SLOT_NAMES) {
    nextSlots[slotName] = nextSlots[slotName].filter(
      item => item.pluginId !== pluginId
    )
  }
  return {
    slots: nextSlots,
    preferencePanes: state.preferencePanes.filter(
      pane => pane.pluginId !== pluginId
    ),
    shortcuts: state.shortcuts.filter(
      shortcut => shortcut.pluginId !== pluginId
    ),
  }
}

interface PluginState {
  records: Record<string, PluginRecord>
  definitions: Record<string, PluginDefinition>
  disposers: Record<string, Disposer[]>
  slots: Record<SlotName, SlotContribution[]>
  preferencePanes: PreferencePaneContribution[]
  shortcuts: ShortcutContribution[]
  appPaths: AppPathsInfo | null
  commandsVersion: number

  setAppPaths: (paths: AppPathsInfo | null) => void
  upsertRecord: (record: PluginRecord) => void
  removeRecord: (pluginId: string) => void
  setPluginStatus: (
    pluginId: string,
    status: PluginStatus,
    error?: string
  ) => void
  setActivePlugin: (
    pluginId: string,
    definition: PluginDefinition,
    disposers: Disposer[]
  ) => void
  clearPluginRuntime: (pluginId: string) => void
  recordPluginCrash: (pluginId: string, error: string) => number
  resetPluginCrashes: (pluginId: string) => void
  addSlotContribution: (contribution: SlotContribution) => void
  removeSlotContribution: (slot: SlotName, key: string) => void
  addPreferencePane: (pane: PreferencePaneContribution) => void
  removePreferencePane: (id: string) => void
  addShortcut: (shortcut: ShortcutContribution) => void
  removeShortcut: (id: string) => void
  bumpCommandsVersion: () => void
}

export const usePluginStore = create<PluginState>()(
  devtools(
    set => ({
      records: {},
      definitions: {},
      disposers: {},
      slots: createEmptySlots(),
      preferencePanes: [],
      shortcuts: [],
      appPaths: null,
      commandsVersion: 0,

      setAppPaths: appPaths => set({ appPaths }, undefined, 'setAppPaths'),

      upsertRecord: record =>
        set(
          state => ({
            records: { ...state.records, [record.manifest.id]: record },
          }),
          undefined,
          'upsertRecord'
        ),

      removeRecord: pluginId =>
        set(
          state => {
            const nextRecords = Object.fromEntries(
              Object.entries(state.records).filter(([id]) => id !== pluginId)
            )
            const nextDefinitions = Object.fromEntries(
              Object.entries(state.definitions).filter(
                ([id]) => id !== pluginId
              )
            )
            const nextDisposers = Object.fromEntries(
              Object.entries(state.disposers).filter(([id]) => id !== pluginId)
            )
            return {
              records: nextRecords,
              definitions: nextDefinitions,
              disposers: nextDisposers,
              ...stripPluginContributions(state, pluginId),
            }
          },
          undefined,
          'removeRecord'
        ),

      setPluginStatus: (pluginId, status, error) =>
        set(
          state => {
            const existing = state.records[pluginId]
            if (!existing) return state
            return {
              records: {
                ...state.records,
                [pluginId]: {
                  ...existing,
                  status,
                  error,
                },
              },
            }
          },
          undefined,
          'setPluginStatus'
        ),

      setActivePlugin: (pluginId, definition, disposers) =>
        set(
          state => {
            const existing = state.records[pluginId]
            if (!existing) return state
            return {
              records: {
                ...state.records,
                [pluginId]: {
                  ...existing,
                  status: 'active',
                  error: undefined,
                },
              },
              definitions: { ...state.definitions, [pluginId]: definition },
              disposers: { ...state.disposers, [pluginId]: disposers },
            }
          },
          undefined,
          'setActivePlugin'
        ),

      clearPluginRuntime: pluginId =>
        set(
          state => {
            const nextDefinitions = Object.fromEntries(
              Object.entries(state.definitions).filter(
                ([id]) => id !== pluginId
              )
            )
            const nextDisposers = Object.fromEntries(
              Object.entries(state.disposers).filter(([id]) => id !== pluginId)
            )
            return {
              definitions: nextDefinitions,
              disposers: nextDisposers,
              ...stripPluginContributions(state, pluginId),
            }
          },
          undefined,
          'clearPluginRuntime'
        ),

      recordPluginCrash: (pluginId, error) => {
        let nextCount = 1
        set(
          state => {
            const existing = state.records[pluginId]
            if (!existing) return state
            nextCount = existing.crashCount + 1
            const tripped = nextCount >= MAX_PLUGIN_CRASHES
            return {
              records: {
                ...state.records,
                [pluginId]: {
                  ...existing,
                  crashCount: nextCount,
                  status: tripped ? 'error' : existing.status,
                  error: tripped
                    ? `Circuit breaker tripped after ${nextCount} crashes: ${error}`
                    : error,
                },
              },
            }
          },
          undefined,
          'recordPluginCrash'
        )
        return nextCount
      },

      resetPluginCrashes: pluginId =>
        set(
          state => {
            const existing = state.records[pluginId]
            if (!existing) return state
            return {
              records: {
                ...state.records,
                [pluginId]: {
                  ...existing,
                  crashCount: 0,
                  error: undefined,
                },
              },
            }
          },
          undefined,
          'resetPluginCrashes'
        ),

      addSlotContribution: contribution =>
        set(
          state => {
            const current = state.slots[contribution.slot]
            const filtered = current.filter(
              item => item.key !== contribution.key
            )
            const next = [...filtered, contribution].sort(
              (a, b) => a.order - b.order
            )
            return {
              slots: {
                ...state.slots,
                [contribution.slot]: next,
              },
            }
          },
          undefined,
          'addSlotContribution'
        ),

      removeSlotContribution: (slot, key) =>
        set(
          state => ({
            slots: {
              ...state.slots,
              [slot]: state.slots[slot].filter(item => item.key !== key),
            },
          }),
          undefined,
          'removeSlotContribution'
        ),

      addPreferencePane: pane =>
        set(
          state => {
            const filtered = state.preferencePanes.filter(
              item => item.id !== pane.id
            )
            const next = [...filtered, pane].sort((a, b) => a.order - b.order)
            return { preferencePanes: next }
          },
          undefined,
          'addPreferencePane'
        ),

      removePreferencePane: id =>
        set(
          state => ({
            preferencePanes: state.preferencePanes.filter(
              item => item.id !== id
            ),
          }),
          undefined,
          'removePreferencePane'
        ),

      addShortcut: shortcut =>
        set(
          state => {
            const filtered = state.shortcuts.filter(
              item => item.id !== shortcut.id
            )
            const next = [...filtered, shortcut].sort(
              (a, b) => b.priority - a.priority
            )
            return { shortcuts: next }
          },
          undefined,
          'addShortcut'
        ),

      removeShortcut: id =>
        set(
          state => ({
            shortcuts: state.shortcuts.filter(item => item.id !== id),
          }),
          undefined,
          'removeShortcut'
        ),

      bumpCommandsVersion: () =>
        set(
          state => ({ commandsVersion: state.commandsVersion + 1 }),
          undefined,
          'bumpCommandsVersion'
        ),
    }),
    { name: 'plugin-store' }
  )
)
