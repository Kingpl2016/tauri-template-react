import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { AppCommand, CommandContext } from '@/core/commands/types'

export type SlotName =
  | 'titlebar-left'
  | 'titlebar-right'
  | 'left-sidebar'
  | 'right-sidebar'
  | 'bottom-panel'
  | 'main-content'
  | 'statusbar-left'
  | 'statusbar-right'
  | 'overlays'

export type PluginPageTarget = 'main-content' | 'right-sidebar' | 'bottom-panel'

export type DockZone = 'left-sidebar' | 'right-sidebar' | 'bottom-panel'
export type LeftNavMode = 'dual' | 'tree' | 'compact'
export type ActivityBarPosition = 'side' | 'top' | 'hidden'
export type PrimarySideBarPosition = 'left' | 'right'
export type BottomPanelAlignment = 'center' | 'justify' | 'left' | 'right'
export type BottomPanelMode = 'tabs' | 'split'
export type UIDensity = 'compact' | 'default' | 'comfortable'
export type RightDockMode = 'tabs' | 'split' | 'columns' | 'stack'

export interface WorkbenchLayoutSnapshot {
  leftSidebarVisible: boolean
  leftNavMode: LeftNavMode
  rightSidebarVisible: boolean
  rightDockMode: RightDockMode
  bottomPanelVisible: boolean
  bottomPanelAlignment: BottomPanelAlignment
  bottomPanelMode: BottomPanelMode
  activityBarPosition: ActivityBarPosition
  primarySideBarPosition: PrimarySideBarPosition
  statusBarVisible: boolean
  commandCenterVisible: boolean
  canvasStyle: 'floating' | 'flush'
}

export interface SavedLayoutPreset {
  id: string
  name: string
  builtin?: boolean
  layout: WorkbenchLayoutSnapshot
}

/**
 * Standard cross-plugin selection payload published on `pluginStateChannel`
 * under the shared key `'workspace:selection'`.
 */
export interface WorkspaceSelection {
  kind: string
  id: string
  label?: string
  payload?: unknown
}

export interface PluginPageViewProps {
  /** Unique pane instance identifier when mounted inside a multi-instance container */
  instanceId?: string
}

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
  | 'services:provide'
  | 'services:call'

export interface PluginLazyConfig {
  onCommand?: string[]
  onSlot?: SlotName[]
}

export interface PluginManifest {
  id: string
  name: string
  version: string
  nameI18n?: Record<string, string>
  entry?: string
  slot?: SlotName
  description?: string
  descriptionI18n?: Record<string, string>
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
  labelKey?: string
  description?: string
  descriptionKey?: string
  group?: string
  groupKey?: string
  icon?: LucideIcon
  isAvailable?: (context: CommandContext) => boolean
}

export interface PluginSlotOptions {
  id?: string
  order?: number
  /** Optional display label shown in Status Bar widget visibility menus */
  label?: string
  labelKey?: string
}

export interface PluginContextMenuActionItem {
  id: string
  label: string
  labelKey?: string
  icon?: LucideIcon
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  danger?: boolean
  onSelect: () => void | Promise<void>
}

export type PluginContextMenuEntry =
  | PluginContextMenuActionItem
  | { type: 'separator' }
  | { type: 'label'; label: string; labelKey?: string }

export interface PluginStatusBarMenuOptions {
  id?: string
  label: string
  labelKey?: string
  icon?: LucideIcon
  shortcut?: string
  order?: number
  checked?: boolean | (() => boolean)
  disabled?: boolean | (() => boolean)
  onSelect: () => void | Promise<void>
}

export interface PluginSettingsOptions {
  id?: string
  labelKey?: string
  icon?: LucideIcon
  order?: number
}

export interface PluginActivityOptions {
  id?: string
  label: string
  labelKey?: string
  /** Icon component for built-in React plugins */
  icon?: LucideIcon
  /** Short fallback text/glyph for external zero-build plugins */
  iconText?: string
  badge?: string | number
  order?: number
  /** Optional views automatically linked & activated when clicking this rail item */
  sidebarView?: PluginView
  mainView?: PluginView
  inspectorView?: PluginView
  onClick?: () => void
}

export interface PluginMenuItemOptions {
  id?: string
  label: string
  labelKey?: string
  /** Optional menu group id/title; defaults to plugin name */
  group?: string
  groupKey?: string
  /** Optional parent menu item id (within the same plugin) for multi-level tree nesting */
  parentId?: string
  icon?: LucideIcon
  badge?: string | number
  order?: number
  onSelect?: () => void
  mainView?: PluginView
  inspectorView?: PluginView
}

export interface PluginPageOptions {
  id?: string
  title: string
  titleKey?: string
  icon?: LucideIcon
  view: PluginView
  order?: number
  /** Activate this page immediately on registration */
  activateOnMount?: boolean
  /** Keep DOM/state alive when hidden in tab mode (default: true for right-sidebar) */
  keepAlive?: boolean
  /** Allow opening multiple independent instances in split/tab containers */
  allowMultiple?: boolean
  /** Optional selection `kind` values this inspector/panel responds to */
  whenSelection?: string[]
  /** Automatically focus this right-sidebar panel when matching `workspace:selection` updates */
  autoFocusOnSelection?: boolean
}

export interface PluginPageHandle {
  readonly key: string
  activate: () => void
  dispose: () => void
}

export interface PluginWindowSize {
  width: number
  height: number
}

export type PluginWindowPlacement = 'center' | 'right'

export interface PluginWindowOptions {
  id: string
  title: string
  titleKey?: string
  icon?: LucideIcon
  view: PluginView
  /** Initial size in px (default 560x640) */
  defaultSize?: PluginWindowSize
  /** Minimum size in px (default 320x240) */
  minSize?: PluginWindowSize
  /** Initial placement when no remembered geometry exists (default 'center') */
  placement?: PluginWindowPlacement
}

export interface PluginWindowHandle {
  readonly key: string
  open: () => void
  close: () => void
  toggle: () => void
  isOpen: () => boolean
  dispose: () => void
}

export interface PluginWindowSummary {
  key: string
  pluginId: string
  title: string
  open: boolean
}

export interface PluginLayoutState {
  leftSidebarVisible: boolean
  leftNavMode: LeftNavMode
  rightSidebarVisible: boolean
  rightDockMode: RightDockMode
  bottomPanelVisible: boolean
  bottomPanelMaximized: boolean
  bottomPanelAlignment: BottomPanelAlignment
  bottomPanelMode: BottomPanelMode
  activityBarPosition: ActivityBarPosition
  primarySideBarPosition: PrimarySideBarPosition
  statusBarVisible: boolean
  commandCenterVisible: boolean
  activeLayoutPresetId: string
  focusMode: boolean
  canvasStyle: 'floating' | 'flush'
  uiDensity: UIDensity
  squareCorners: boolean
  activitySection: string
  theme: 'light' | 'dark' | 'system'
}

export interface PluginLayoutPageSummary {
  key: string
  pluginId: string
  target: PluginPageTarget
  title: string
  active: boolean
}

export interface PluginLayoutController {
  openLeftSidebar: () => void
  closeLeftSidebar: () => void
  setLeftNavMode: (mode: LeftNavMode) => void
  openRightSidebar: () => void
  closeRightSidebar: () => void
  toggleRightPane: (key: string) => void
  openBottomPanel: () => void
  closeBottomPanel: () => void
  toggleBottomPanel: () => void
  setBottomPanelMaximized: (maximized: boolean) => void
  setBottomPanelAlignment: (alignment: BottomPanelAlignment) => void
  setBottomPanelMode: (mode: BottomPanelMode) => void
  setActivityBarPosition: (position: ActivityBarPosition) => void
  setPrimarySideBarPosition: (position: PrimarySideBarPosition) => void
  setStatusBarVisible: (visible: boolean) => void
  setCommandCenterVisible: (visible: boolean) => void
  setFocusMode: (enabled: boolean) => void
  setCanvasStyle: (style: 'floating' | 'flush') => void
  setUiDensity: (density: UIDensity) => void
  setSquareCorners: (enabled: boolean) => void
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  activatePage: (target: PluginPageTarget, key: string) => void
  openRightPane: (
    key: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => string
  openBottomPane: (
    key: string,
    options?: { split?: boolean; duplicate?: boolean }
  ) => string
  openFloatingPane: (pageKey: string) => void
  closeFloatingPane: (pageKey: string) => void
  /** Open a non-modal floating window registered via `app.ui.window()` */
  openWindow: (key: string) => void
  closeWindow: (key: string) => void
  toggleWindow: (key: string) => void
  listWindows: () => PluginWindowSummary[]
  setRightDockMode: (mode: RightDockMode) => void
  moveView: (pageKey: string, targetZone: DockZone) => void
  resetViewLocations: () => void
  applyLayoutPreset: (presetId: string) => void
  saveLayoutPreset: (name: string) => SavedLayoutPreset
  deleteLayoutPreset: (id: string) => void
  listLayoutPresets: () => SavedLayoutPreset[]
  resetLayout: () => void
  listPages: (target?: PluginPageTarget) => PluginLayoutPageSummary[]
  getState: () => PluginLayoutState
  subscribe?: (listener: () => void) => Disposer
}

export interface PluginStateChannel {
  /** Read current value from plugin-scoped channel */
  get: <T = unknown>(key: string, defaultValue?: T) => T | undefined
  /** Update plugin-scoped value and notify subscribers immediately */
  set: <T = unknown>(key: string, value: T) => void
  /** Subscribe to plugin-scoped value changes; fires immediately by default if cached */
  subscribe: <T = unknown>(
    key: string,
    handler: (value: T | undefined) => void,
    options?: { immediate?: boolean }
  ) => Disposer
  /** Read current value from explicit cross-plugin shared channel */
  sharedGet: <T = unknown>(key: string, defaultValue?: T) => T | undefined
  /** Update cross-plugin shared value */
  sharedSet: <T = unknown>(key: string, value: T) => void
  /** Subscribe to cross-plugin shared value changes */
  sharedSubscribe: <T = unknown>(
    key: string,
    handler: (value: T | undefined) => void,
    options?: { immediate?: boolean }
  ) => Disposer
}

export interface PluginServiceOptions {
  description?: string
  /** Standard JSON Schema (Draft-07) describing expected arguments */
  inputSchema?: Record<string, unknown>
  /** Whether AI agents should ask user confirmation before invoking (default: true) */
  requiresConfirmation?: boolean
}

export interface PluginServiceDescriptor {
  name: string
  pluginId: string
  description?: string
  inputSchema?: Record<string, unknown>
  requiresConfirmation: boolean
}

export interface PluginServicesClient {
  provide: <TArgs = unknown, TResult = unknown>(
    serviceName: string,
    handler: (args: TArgs) => TResult | Promise<TResult>,
    options?: PluginServiceOptions
  ) => Disposer
  call: <TArgs = unknown, TResult = unknown>(
    serviceName: string,
    args?: TArgs
  ) => Promise<TResult>
  list: () => PluginServiceDescriptor[]
}

export interface PluginCommandSummary {
  id: string
  label: string
  description?: string
  group?: string
  shortcut?: string
}

export interface PluginSkillEntry {
  dirName: string
  rawContent: string
  source: string
  dirPath: string
  pluginId: string | null
}

export interface PluginSummary {
  id: string
  name: string
  version: string
  status: string
  source: string
  description?: string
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
    /** Register an icon button on the left ActivityRail with optional linked views */
    activity: (options: PluginActivityOptions) => Disposer
    /** Register a grouped / nested navigation menu item for the left sidebar */
    menu: (options: PluginMenuItemOptions) => Disposer
    /** Register a named, switchable page in main-content or right-sidebar */
    page: (
      target: PluginPageTarget,
      options: PluginPageOptions
    ) => PluginPageHandle
    /** Register a non-modal, draggable & resizable floating window */
    window: (options: PluginWindowOptions) => PluginWindowHandle
    /** Open a themed right-click context menu at viewport coordinates */
    showContextMenu: (
      entries: PluginContextMenuEntry[],
      position: { x: number; y: number }
    ) => void
    /** Contribute a custom action or checkable toggle to the Status Bar right-click menu */
    statusBarMenu: (options: PluginStatusBarMenuOptions) => Disposer
    /** Programmatically control shell panels and active pages */
    readonly layout: PluginLayoutController
  }

  /** Sticky key-value reactive state channel for cross-panel & cross-plugin sync */
  state: PluginStateChannel

  /** Request/response RPC registry between plugins */
  services: PluginServicesClient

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
    /** List all currently available application and plugin commands */
    list: () => PluginCommandSummary[]
    /** Execute a registered command by ID */
    execute: (id: string) => Promise<{ success: boolean; error?: string }>
  }

  storage: {
    get: <T = unknown>(key: string, defaultValue?: T) => Promise<T | null>
    set: (key: string, value: unknown) => Promise<void>
    remove: (key: string) => Promise<void>
  }

  /** Portable JSON config files under `<AppRoot>/config/<name>.json` */
  config: {
    get: <T = unknown>(name: string, defaultValue?: T) => Promise<T | null>
    set: (name: string, value: unknown) => Promise<void>
    openDir: () => Promise<void>
  }

  /** Agent Skills (`SKILL.md`) under `<AppRoot>/skills/` and enabled plugin `skills/` */
  skills: {
    list: () => Promise<PluginSkillEntry[]>
    save: (dirName: string, content: string) => Promise<PluginSkillEntry>
    remove: (dirName: string) => Promise<void>
    openDir: () => Promise<void>
  }

  /** Read-only summary of discovered plugins */
  plugins: {
    list: () => PluginSummary[]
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
  label?: string
  labelKey?: string
}

export interface StatusBarMenuContribution {
  key: string
  pluginId: string
  label: string
  labelKey?: string
  icon?: LucideIcon
  shortcut?: string
  order: number
  checked?: boolean | (() => boolean)
  disabled?: boolean | (() => boolean)
  onSelect: () => void | Promise<void>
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

export interface ActivityContribution {
  key: string
  pluginId: string
  label: string
  labelKey?: string
  icon?: LucideIcon
  iconText?: string
  badge?: string | number
  order: number
  sidebarComponent?: PluginReactComponent
  onActivate: () => void
}

export interface MenuContribution {
  key: string
  id: string
  pluginId: string
  label: string
  labelKey?: string
  group: string
  groupKey?: string
  parentId?: string
  icon?: LucideIcon
  badge?: string | number
  order: number
  onActivate: () => void
}

export interface PageContribution {
  key: string
  pluginId: string
  target: PluginPageTarget
  title: string
  titleKey?: string
  icon?: LucideIcon
  component: PluginReactComponent
  order: number
  keepAlive: boolean
  allowMultiple: boolean
  whenSelection?: string[]
  autoFocusOnSelection?: boolean
}

export interface WindowContribution {
  key: string
  pluginId: string
  title: string
  titleKey?: string
  icon?: LucideIcon
  component: PluginReactComponent
  defaultSize: PluginWindowSize
  minSize: PluginWindowSize
  placement: PluginWindowPlacement
}
