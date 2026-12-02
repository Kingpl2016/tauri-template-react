import type {
  ActivityContribution,
  Disposer,
  MenuContribution,
  PageContribution,
  PluginDefinition,
  PluginManifest,
  PluginPageTarget,
  PluginRuntimeType,
  PreferencePaneContribution,
  ShortcutContribution,
  SlotContribution,
  SlotName,
  StatusBarMenuContribution,
  WindowContribution,
} from '@/core/plugin-api'
import type { AppPathsInfo } from '@/core/tauri/tauri-bindings'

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

export interface PluginState {
  records: Record<string, PluginRecord>
  definitions: Record<string, PluginDefinition>
  disposers: Record<string, Disposer[]>
  slots: Record<SlotName, SlotContribution[]>
  preferencePanes: PreferencePaneContribution[]
  shortcuts: ShortcutContribution[]
  activityItems: ActivityContribution[]
  menuItems: MenuContribution[]
  pages: Record<PluginPageTarget, PageContribution[]>
  activePageKeys: Record<PluginPageTarget, string | null>
  windows: WindowContribution[]
  statusBarMenuItems: StatusBarMenuContribution[]
  appPaths: AppPathsInfo | null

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
  addActivityContribution: (item: ActivityContribution) => void
  removeActivityContribution: (key: string) => void
  addMenuContribution: (item: MenuContribution) => void
  removeMenuContribution: (key: string) => void
  addPageContribution: (page: PageContribution, activate?: boolean) => void
  removePageContribution: (target: PluginPageTarget, key: string) => void
  setActivePageKey: (target: PluginPageTarget, key: string | null) => void
  addWindowContribution: (item: WindowContribution) => void
  removeWindowContribution: (key: string) => void
  addStatusBarMenuContribution: (item: StatusBarMenuContribution) => void
  removeStatusBarMenuContribution: (key: string) => void
}
