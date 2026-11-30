import type { RightDockMode } from '@/core/plugin-api'
import type { CanvasStyle, UIDensity } from '@/core/store/ui-store'

export type ShellProfileId =
  | 'studio'
  | 'design-canvas'
  | 'workbench'
  | 'minimal'

export interface ShellLayoutProfile {
  readonly id: ShellProfileId
  readonly showLeftRail: boolean
  readonly showRightRail: boolean
  readonly rightDockDefaultMode: RightDockMode
  readonly rightDockMaxSplit: number
  readonly showStatusBar: boolean
  readonly defaultCanvasStyle: CanvasStyle
  readonly defaultDensity: UIDensity
  readonly enableBuiltinInspector: boolean
}

export const SHELL_PROFILES: Record<ShellProfileId, ShellLayoutProfile> = {
  /** Balanced desktop workspace (Obsidian / Cursor / AI Studio style) */
  studio: {
    id: 'studio',
    showLeftRail: true,
    showRightRail: true,
    rightDockDefaultMode: 'tabs',
    rightDockMaxSplit: 3,
    showStatusBar: true,
    defaultCanvasStyle: 'floating',
    defaultDensity: 'default',
    enableBuiltinInspector: true,
  },
  /** Flush full-bleed canvas with stacked property inspector (Figma / CAD / 3D style) */
  'design-canvas': {
    id: 'design-canvas',
    showLeftRail: false,
    showRightRail: true,
    rightDockDefaultMode: 'stack',
    rightDockMaxSplit: 3,
    showStatusBar: true,
    defaultCanvasStyle: 'flush',
    defaultDensity: 'compact',
    enableBuiltinInspector: true,
  },
  /** High-density multi-panel split console (IDE / Financial / Industrial SCADA style) */
  workbench: {
    id: 'workbench',
    showLeftRail: true,
    showRightRail: true,
    rightDockDefaultMode: 'split',
    rightDockMaxSplit: 3,
    showStatusBar: true,
    defaultCanvasStyle: 'flush',
    defaultDensity: 'compact',
    enableBuiltinInspector: true,
  },
  /** Distraction-free utility app shell */
  minimal: {
    id: 'minimal',
    showLeftRail: true,
    showRightRail: false,
    rightDockDefaultMode: 'tabs',
    rightDockMaxSplit: 2,
    showStatusBar: false,
    defaultCanvasStyle: 'floating',
    defaultDensity: 'comfortable',
    enableBuiltinInspector: false,
  },
}

export interface AppShellConfig {
  readonly appName: string
  readonly defaultProfile: ShellProfileId
  readonly layout: ShellLayoutProfile
}

/**
 * Single declarative template entry point for adapting this shell to any vertical/industry desktop app.
 * Switch `defaultProfile` or override individual `layout` flags without modifying shell internals.
 */
const ACTIVE_PROFILE: ShellProfileId = 'studio'

export const APP_SHELL_CONFIG: AppShellConfig = {
  appName: 'Tauri Studio',
  defaultProfile: ACTIVE_PROFILE,
  layout: {
    ...SHELL_PROFILES[ACTIVE_PROFILE],
  },
}
