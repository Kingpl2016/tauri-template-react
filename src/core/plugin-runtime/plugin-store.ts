import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import {
  createEmptyPages,
  createEmptySlots,
  omitRecordKey,
  stripPluginContributions,
  upsertOrderedItem,
} from './plugin-store-helpers'
import type { PluginRecord, PluginState } from './plugin-store-types'

export const MAX_PLUGIN_CRASHES = 3
export type { PluginRecord } from './plugin-store-types'

export const usePluginStore = create<PluginState>()(
  devtools(
    set => ({
      records: {},
      definitions: {},
      disposers: {},
      slots: createEmptySlots(),
      preferencePanes: [],
      shortcuts: [],
      activityItems: [],
      menuItems: [],
      pages: createEmptyPages(),
      activePageKeys: {
        'main-content': null,
        'right-sidebar': null,
        'bottom-panel': null,
      },
      windows: [],
      statusBarMenuItems: [],
      appPaths: null,

      setAppPaths: appPaths => set({ appPaths }, undefined, 'setAppPaths'),

      upsertRecord: (record: PluginRecord) =>
        set(
          state => ({
            records: { ...state.records, [record.manifest.id]: record },
          }),
          undefined,
          'upsertRecord'
        ),

      removeRecord: pluginId =>
        set(
          state => ({
            records: omitRecordKey(state.records, pluginId),
            definitions: omitRecordKey(state.definitions, pluginId),
            disposers: omitRecordKey(state.disposers, pluginId),
            ...stripPluginContributions(state, pluginId),
          }),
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
                [pluginId]: { ...existing, status, error },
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
                [pluginId]: { ...existing, status: 'active', error: undefined },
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
          state => ({
            definitions: omitRecordKey(state.definitions, pluginId),
            disposers: omitRecordKey(state.disposers, pluginId),
            ...stripPluginContributions(state, pluginId),
          }),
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
                [pluginId]: { ...existing, crashCount: 0, error: undefined },
              },
            }
          },
          undefined,
          'resetPluginCrashes'
        ),

      addSlotContribution: contribution =>
        set(
          state => ({
            slots: {
              ...state.slots,
              [contribution.slot]: upsertOrderedItem(
                state.slots[contribution.slot],
                contribution,
                item => item.key,
                (a, b) => a.order - b.order
              ),
            },
          }),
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
          state => ({
            preferencePanes: upsertOrderedItem(
              state.preferencePanes,
              pane,
              item => item.id,
              (a, b) => a.order - b.order
            ),
          }),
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
          state => ({
            shortcuts: upsertOrderedItem(
              state.shortcuts,
              shortcut,
              item => item.id,
              (a, b) => b.priority - a.priority
            ),
          }),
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

      addActivityContribution: item =>
        set(
          state => ({
            activityItems: upsertOrderedItem(
              state.activityItems,
              item,
              existing => existing.key,
              (a, b) => a.order - b.order
            ),
          }),
          undefined,
          'addActivityContribution'
        ),

      removeActivityContribution: key =>
        set(
          state => ({
            activityItems: state.activityItems.filter(item => item.key !== key),
          }),
          undefined,
          'removeActivityContribution'
        ),

      addMenuContribution: item =>
        set(
          state => ({
            menuItems: upsertOrderedItem(
              state.menuItems,
              item,
              existing => existing.key,
              (a, b) => a.order - b.order
            ),
          }),
          undefined,
          'addMenuContribution'
        ),

      removeMenuContribution: key =>
        set(
          state => ({
            menuItems: state.menuItems.filter(item => item.key !== key),
          }),
          undefined,
          'removeMenuContribution'
        ),

      addPageContribution: (page, activate = false) =>
        set(
          state => {
            const nextList = upsertOrderedItem(
              state.pages[page.target],
              page,
              item => item.key,
              (a, b) => a.order - b.order
            )
            const currentActive = state.activePageKeys[page.target]
            const nextActive = activate ? page.key : (currentActive ?? page.key)
            return {
              pages: {
                ...state.pages,
                [page.target]: nextList,
              },
              activePageKeys: {
                ...state.activePageKeys,
                [page.target]: nextActive,
              },
            }
          },
          undefined,
          'addPageContribution'
        ),

      removePageContribution: (target, key) =>
        set(
          state => {
            const nextList = state.pages[target].filter(
              item => item.key !== key
            )
            const currentActive = state.activePageKeys[target]
            const nextActive =
              currentActive === key ? (nextList[0]?.key ?? null) : currentActive
            return {
              pages: {
                ...state.pages,
                [target]: nextList,
              },
              activePageKeys: {
                ...state.activePageKeys,
                [target]: nextActive,
              },
            }
          },
          undefined,
          'removePageContribution'
        ),

      setActivePageKey: (target, key) =>
        set(
          state => ({
            activePageKeys: {
              ...state.activePageKeys,
              [target]: key,
            },
          }),
          undefined,
          'setActivePageKey'
        ),

      addWindowContribution: item =>
        set(
          state => ({
            windows: [
              ...state.windows.filter(existing => existing.key !== item.key),
              item,
            ],
          }),
          undefined,
          'addWindowContribution'
        ),

      removeWindowContribution: key =>
        set(
          state => ({
            windows: state.windows.filter(item => item.key !== key),
          }),
          undefined,
          'removeWindowContribution'
        ),

      addStatusBarMenuContribution: item =>
        set(
          state => ({
            statusBarMenuItems: upsertOrderedItem(
              state.statusBarMenuItems,
              item,
              entry => entry.key,
              (a, b) => a.order - b.order
            ),
          }),
          undefined,
          'addStatusBarMenuContribution'
        ),

      removeStatusBarMenuContribution: key =>
        set(
          state => ({
            statusBarMenuItems: state.statusBarMenuItems.filter(
              entry => entry.key !== key
            ),
          }),
          undefined,
          'removeStatusBarMenuContribution'
        ),
    }),
    { name: 'plugin-store' }
  )
)
