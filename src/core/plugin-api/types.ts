import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { AppCommand, CommandContext } from '@/core/commands/types'

export type SlotName =
  | 'titlebar-left'
  | 'titlebar-right'
  | 'left-sidebar'
  | 'right-sidebar'
  | 'main-content'
  | 'statusbar-left'
  | 'statusbar-right'
  | 'overlays'

export type PluginRuntimeType = 'builtin' | 'esm' | 'iframe' | 'worker'

export type PluginPermission =
  | 'storage:local'
  | 'commands:register'
  | 'commands:execute'
  | 'notifications:send'
  | 'events:emit'
  | 'events:listen'
  | 'ui:slots'
  | 'ui:settings'

export interface PluginLazyConfig {
  onCommand?: string[]
  onSlot?: SlotName[]
}

export interface PluginManifest {
  id: string
  name: string
  version: string
  entry?: string
  slot?: SlotName
  description?: string
  author?: string
  runtime?: PluginRuntimeType
  permissions?: PluginPermission[]
  lazy?: PluginLazyConfig
}

export interface PluginMountContext {
  container: HTMLElement
  theme: 'light' | 'dark'
}

export type Disposer = () => void

export type PluginMountFn =
  ((ctx: PluginMountContext) => void) | ((ctx: PluginMountContext) => Disposer)

export type PluginReactComponent = ComponentType<Record<string, unknown>>

export type PluginView = PluginReactComponent | PluginMountFn

export interface PluginCommandOptions {
  shortcut?: string
  description?: string
  group?: string
  icon?: LucideIcon
  isAvailable?: (context: CommandContext) => boolean
}

export interface PluginSlotOptions {
  id?: string
  order?: number
}

export interface PluginSettingsOptions {
  id?: string
  labelKey?: string
  icon?: LucideIcon
  order?: number
}

export interface PluginApp {
  readonly id: string
  readonly manifest: PluginManifest

  ui: {
    /** Register a React component (builtin) or DOM mount function (external ESM) into a UI slot */
    slot: (
      name: SlotName,
      view: PluginView,
      options?: PluginSlotOptions
    ) => Disposer
    /** Explicitly mount a framework-agnostic DOM view into a UI slot */
    mount: (
      name: SlotName,
      mountFn: PluginMountFn,
      options?: PluginSlotOptions
    ) => Disposer
    /** Register a settings pane inside the Preferences dialog */
    settings: (
      label: string,
      view: PluginView,
      options?: PluginSettingsOptions
    ) => Disposer
  }

  commands: {
    /** Register a command (and optional global shortcut) in one call */
    add: (
      id: string,
      label: string,
      run: (context: CommandContext) => void | Promise<void>,
      options?: PluginCommandOptions
    ) => Disposer
    /** Batch-register legacy AppCommand objects */
    addMany: (commands: AppCommand[]) => Disposer
  }

  storage: {
    get: <T = unknown>(key: string, defaultValue?: T) => Promise<T | null>
    set: (key: string, value: unknown) => Promise<void>
    remove: (key: string) => Promise<void>
  }

  events: {
    on: <T = unknown>(
      eventName: string,
      handler: (payload: T) => void
    ) => Disposer
    emit: (eventName: string, payload?: unknown) => void
    onTauri: <T = unknown>(
      eventName: string,
      handler: (payload: T) => void
    ) => Disposer
  }

  i18n: {
    add: (
      lng: string,
      resources: Record<string, unknown>,
      ns?: string
    ) => Disposer
  }

  toast: (message: string, type?: 'success' | 'error' | 'info') => void

  logger: {
    debug: (message: string, meta?: Record<string, unknown>) => void
    info: (message: string, meta?: Record<string, unknown>) => void
    warn: (message: string, meta?: Record<string, unknown>) => void
    error: (message: string, meta?: Record<string, unknown>) => void
  }
}

export type PluginSetupFn =
  | ((app: PluginApp) => void)
  | ((app: PluginApp) => Disposer)
  | ((app: PluginApp) => Promise<void>)
  | ((app: PluginApp) => Promise<Disposer>)

export interface PluginDefinition {
  id?: string
  name?: string
  version?: string
  description?: string
  author?: string
  permissions?: PluginPermission[]
  lazy?: PluginLazyConfig
  setup: PluginSetupFn
  dispose?: () => void | Promise<void>
}

export interface BuiltinPluginDescriptor {
  manifest: PluginManifest
  load: () => Promise<PluginDefinition>
}

export interface SlotContribution {
  key: string
  pluginId: string
  slot: SlotName
  component: PluginReactComponent
  order: number
}

export interface PreferencePaneContribution {
  id: string
  pluginId: string
  label: string
  labelKey?: string
  icon: LucideIcon
  component: ComponentType
  order: number
}

export interface ShortcutContribution {
  id: string
  pluginId: string
  combo: string
  handler: (context: CommandContext) => void
  when?: (context: CommandContext) => boolean
  priority: number
}
