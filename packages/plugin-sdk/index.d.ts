export type ExternalSlotName =
  | 'titlebar-left'
  | 'titlebar-right'
  | 'left-sidebar'
  | 'right-sidebar'
  | 'bottom-panel'
  | 'main-content'
  | 'statusbar-left'
  | 'statusbar-right'
  | 'overlays'

export type ExternalPageTarget =
  'main-content' | 'right-sidebar' | 'bottom-panel'

export type ExternalPermission =
  | 'storage:local'
  | 'commands:register'
  | 'commands:execute'
  | 'notifications:send'
  | 'events:emit'
  | 'events:listen'
  | 'ui:slots'
  | 'ui:settings'
  | 'services:provide'
  | 'services:call'

export type Disposer = () => void

export interface ExternalMountContext {
  container: HTMLElement
  theme: 'light' | 'dark'
}

export type ExternalMountFn = (ctx: ExternalMountContext) => void | Disposer

export interface ExternalCommandSummary {
  id: string
  label: string
  description?: string
  group?: string
  shortcut?: string
}

export interface ExternalServiceDescriptor {
  name: string
  pluginId: string
  description?: string
  inputSchema?: Record<string, unknown>
  requiresConfirmation: boolean
}

export interface ExternalPluginManifest {
  id: string
  name: string
  version: string
  nameI18n?: Record<string, string>
  entry?: string
  slot?: ExternalSlotName
  description?: string
  descriptionI18n?: Record<string, string>
  author?: string
  runtime?: 'esm' | 'iframe' | 'worker'
  permissions?: ExternalPermission[]
  lazy?: {
    onCommand?: string[]
    onSlot?: ExternalSlotName[]
  }
}

export interface ExternalPageHandle {
  readonly key: string
  activate: () => void
  dispose: () => void
}

export interface ExternalWindowHandle {
  readonly key: string
  open: () => void
  close: () => void
  toggle: () => void
  isOpen: () => boolean
  dispose: () => void
}

export interface ExternalPluginApp {
  readonly id: string
  readonly manifest: ExternalPluginManifest
  ui: {
    slot: (
      name: ExternalSlotName,
      view: ExternalMountFn,
      options?: {
        id?: string
        order?: number
        label?: string
        labelKey?: string
      }
    ) => Disposer
    mount: (
      name: ExternalSlotName,
      mountFn: ExternalMountFn,
      options?: {
        id?: string
        order?: number
        label?: string
        labelKey?: string
      }
    ) => Disposer
    settings: (
      label: string,
      view: ExternalMountFn,
      options?: { id?: string; labelKey?: string; order?: number }
    ) => Disposer
    activity: (options: {
      id?: string
      label: string
      labelKey?: string
      iconText?: string
      badge?: string | number
      order?: number
      sidebarView?: ExternalMountFn
      mainView?: ExternalMountFn
      inspectorView?: ExternalMountFn
      onClick?: () => void
    }) => Disposer
    menu: (options: {
      id?: string
      label: string
      labelKey?: string
      group?: string
      groupKey?: string
      parentId?: string
      badge?: string | number
      order?: number
      onSelect?: () => void
      mainView?: ExternalMountFn
      inspectorView?: ExternalMountFn
    }) => Disposer
    page: (
      target: ExternalPageTarget,
      options: {
        id?: string
        title: string
        titleKey?: string
        view: ExternalMountFn
        order?: number
        activateOnMount?: boolean
        keepAlive?: boolean
        allowMultiple?: boolean
        whenSelection?: string[]
        autoFocusOnSelection?: boolean
      }
    ) => ExternalPageHandle
    /** Non-modal, draggable & resizable floating window */
    window: (options: {
      id: string
      title: string
      titleKey?: string
      view: ExternalMountFn
      defaultSize?: { width: number; height: number }
      minSize?: { width: number; height: number }
      placement?: 'center' | 'right'
    }) => ExternalWindowHandle
    showContextMenu: (
      entries: Array<
        | {
            id: string
            label: string
            labelKey?: string
            shortcut?: string
            checked?: boolean
            disabled?: boolean
            danger?: boolean
            onSelect: () => void | Promise<void>
          }
        | { type: 'separator' }
        | { type: 'label'; label: string; labelKey?: string }
      >,
      position: { x: number; y: number }
    ) => void
    statusBarMenu: (options: {
      id?: string
      label: string
      labelKey?: string
      shortcut?: string
      order?: number
      checked?: boolean | (() => boolean)
      disabled?: boolean | (() => boolean)
      onSelect: () => void | Promise<void>
    }) => Disposer
    readonly layout: {
      openLeftSidebar: () => void
      closeLeftSidebar: () => void
      openRightSidebar: () => void
      closeRightSidebar: () => void
      toggleRightPane: (key: string) => void
      openBottomPanel: () => void
      closeBottomPanel: () => void
      toggleBottomPanel: () => void
      setFocusMode: (enabled: boolean) => void
      activatePage: (target: ExternalPageTarget, key: string) => void
      setTheme: (theme: 'light' | 'dark' | 'system') => void
      openWindow: (key: string) => void
      closeWindow: (key: string) => void
      toggleWindow: (key: string) => void
    }
  }
  state: {
    get: <T = unknown>(key: string, defaultValue?: T) => T | undefined
    set: <T = unknown>(key: string, value: T) => void
    subscribe: <T = unknown>(
      key: string,
      handler: (value: T | undefined) => void,
      options?: { immediate?: boolean }
    ) => Disposer
    sharedGet: <T = unknown>(key: string, defaultValue?: T) => T | undefined
    sharedSet: <T = unknown>(key: string, value: T) => void
    sharedSubscribe: <T = unknown>(
      key: string,
      handler: (value: T | undefined) => void,
      options?: { immediate?: boolean }
    ) => Disposer
  }
  services: {
    provide: <TArgs = unknown, TResult = unknown>(
      serviceName: string,
      handler: (args: TArgs) => TResult | Promise<TResult>,
      options?: {
        description?: string
        inputSchema?: Record<string, unknown>
        requiresConfirmation?: boolean
      }
    ) => Disposer
    call: <TArgs = unknown, TResult = unknown>(
      serviceName: string,
      args?: TArgs
    ) => Promise<TResult>
    list: () => ExternalServiceDescriptor[]
  }
  commands: {
    add: (
      id: string,
      label: string,
      run: () => void | Promise<void>,
      options?: {
        shortcut?: string
        labelKey?: string
        description?: string
        descriptionKey?: string
        group?: string
        groupKey?: string
      }
    ) => Disposer
    list: () => ExternalCommandSummary[]
    execute: (id: string) => Promise<{ success: boolean; error?: string }>
  }
  storage: {
    get: <T = unknown>(key: string, defaultValue?: T) => Promise<T | null>
    set: (key: string, value: unknown) => Promise<void>
    remove: (key: string) => Promise<void>
  }
  config: {
    get: <T = unknown>(name: string, defaultValue?: T) => Promise<T | null>
    set: (name: string, value: unknown) => Promise<void>
    openDir: () => Promise<void>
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
    addResources: (
      bundles: Record<string, Record<string, unknown>>,
      ns?: string
    ) => Disposer
    t: (key: string, options?: Record<string, unknown>) => string
    getLanguage: () => string
    onLanguageChange: (handler: (lng: string) => void) => Disposer
  }
  toast: (message: string, type?: 'success' | 'error' | 'info') => void
  logger: {
    debug: (message: string, meta?: Record<string, unknown>) => void
    info: (message: string, meta?: Record<string, unknown>) => void
    warn: (message: string, meta?: Record<string, unknown>) => void
    error: (message: string, meta?: Record<string, unknown>) => void
  }
}

export type ExternalPluginSetupFn = (
  app: ExternalPluginApp
) => void | Disposer | Promise<void | Disposer>

export interface ExternalPluginDefinition {
  id?: string
  name?: string
  version?: string
  description?: string
  author?: string
  permissions?: ExternalPermission[]
  lazy?: ExternalPluginManifest['lazy']
  setup: ExternalPluginSetupFn
  dispose?: () => void | Promise<void>
}

export interface SandboxRpcBridge {
  toast: (
    message: string,
    type?: 'success' | 'error' | 'info'
  ) => Promise<boolean>
  storage: {
    get: <T = unknown>(key: string, defaultValue?: T) => Promise<T | null>
    set: (key: string, value: unknown) => Promise<boolean>
    remove: (key: string) => Promise<boolean>
  }
  events: {
    emit: (eventName: string, payload?: unknown) => Promise<boolean>
    on: <T = unknown>(
      eventName: string,
      handler: (payload: T) => void
    ) => Disposer
  }
  state: {
    get: <T = unknown>(key: string, defaultValue?: T) => Promise<T | undefined>
    set: (key: string, value: unknown) => Promise<boolean>
    subscribe: <T = unknown>(
      key: string,
      handler: (value: T | undefined) => void
    ) => Disposer
    sharedGet: <T = unknown>(
      key: string,
      defaultValue?: T
    ) => Promise<T | undefined>
    sharedSet: (key: string, value: unknown) => Promise<boolean>
    sharedSubscribe: <T = unknown>(
      key: string,
      handler: (value: T | undefined) => void
    ) => Disposer
  }
  services: {
    call: <TArgs = unknown, TResult = unknown>(
      serviceName: string,
      args?: TArgs
    ) => Promise<TResult>
  }
  commands: {
    list: () => Promise<ExternalCommandSummary[]>
    execute: (commandId: string) => Promise<boolean>
  }
  logger: {
    debug: (message: string, meta?: Record<string, unknown>) => Promise<boolean>
    info: (message: string, meta?: Record<string, unknown>) => Promise<boolean>
    warn: (message: string, meta?: Record<string, unknown>) => Promise<boolean>
    error: (message: string, meta?: Record<string, unknown>) => Promise<boolean>
  }
}

export interface WindowAppPlugin extends SandboxRpcBridge {
  ui: {
    openLeftSidebar: () => Promise<boolean>
    closeLeftSidebar: () => Promise<boolean>
    openRightSidebar: () => Promise<boolean>
    closeRightSidebar: () => Promise<boolean>
    setFocusMode: (enabled: boolean) => Promise<boolean>
  }
  i18n: {
    getLanguage: () => string
    onLanguageChange: (handler: (lng: string) => void) => Disposer
  }
}

declare global {
  interface Window {
    AppPlugin?: WindowAppPlugin
  }
}

export function defineExternalPlugin(
  definition: ExternalPluginDefinition | ExternalPluginSetupFn
): ExternalPluginDefinition
export function createMountedView(mountFn: ExternalMountFn): ExternalMountFn
export function getAppPluginBridge(): WindowAppPlugin
export function injectPluginStyles(styleId: string, cssText: string): Disposer
export function observeHostTheme(
  onChange: (theme: 'light' | 'dark') => void,
  immediate?: boolean
): Disposer
export function createWorkerBridge(): SandboxRpcBridge
