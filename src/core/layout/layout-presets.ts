import type {
  SavedLayoutPreset,
  WorkbenchLayoutSnapshot,
} from '@/core/plugin-api'

export const DEFAULT_WORKBENCH_LAYOUT: WorkbenchLayoutSnapshot = {
  leftSidebarVisible: true,
  leftNavMode: 'dual',
  rightSidebarVisible: false,
  rightDockMode: 'tabs',
  bottomPanelVisible: false,
  bottomPanelAlignment: 'center',
  bottomPanelMode: 'tabs',
  activityBarPosition: 'side',
  primarySideBarPosition: 'left',
  statusBarVisible: true,
  commandCenterVisible: true,
  canvasStyle: 'floating',
}

export const BUILTIN_LAYOUT_PRESETS: readonly SavedLayoutPreset[] = [
  {
    id: 'studio',
    name: 'Studio',
    builtin: true,
    layout: { ...DEFAULT_WORKBENCH_LAYOUT },
  },
  {
    id: 'vscode',
    name: 'VS Code',
    builtin: true,
    layout: {
      leftSidebarVisible: true,
      leftNavMode: 'dual',
      rightSidebarVisible: false,
      rightDockMode: 'split',
      bottomPanelVisible: true,
      bottomPanelAlignment: 'center',
      bottomPanelMode: 'tabs',
      activityBarPosition: 'side',
      primarySideBarPosition: 'left',
      statusBarVisible: true,
      commandCenterVisible: true,
      canvasStyle: 'flush',
    },
  },
  {
    id: 'workbench',
    name: 'Workbench',
    builtin: true,
    layout: {
      leftSidebarVisible: true,
      leftNavMode: 'dual',
      rightSidebarVisible: true,
      rightDockMode: 'split',
      bottomPanelVisible: true,
      bottomPanelAlignment: 'justify',
      bottomPanelMode: 'split',
      activityBarPosition: 'side',
      primarySideBarPosition: 'left',
      statusBarVisible: true,
      commandCenterVisible: true,
      canvasStyle: 'flush',
    },
  },
  {
    id: 'design-canvas',
    name: 'Design',
    builtin: true,
    layout: {
      leftSidebarVisible: false,
      leftNavMode: 'dual',
      rightSidebarVisible: true,
      rightDockMode: 'stack',
      bottomPanelVisible: false,
      bottomPanelAlignment: 'center',
      bottomPanelMode: 'tabs',
      activityBarPosition: 'hidden',
      primarySideBarPosition: 'left',
      statusBarVisible: true,
      commandCenterVisible: true,
      canvasStyle: 'flush',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    builtin: true,
    layout: {
      leftSidebarVisible: true,
      leftNavMode: 'dual',
      rightSidebarVisible: false,
      rightDockMode: 'tabs',
      bottomPanelVisible: false,
      bottomPanelAlignment: 'center',
      bottomPanelMode: 'tabs',
      activityBarPosition: 'top',
      primarySideBarPosition: 'left',
      statusBarVisible: false,
      commandCenterVisible: true,
      canvasStyle: 'floating',
    },
  },
] as const

export function findBuiltinLayoutPreset(
  presetId: string
): SavedLayoutPreset | undefined {
  return BUILTIN_LAYOUT_PRESETS.find(preset => preset.id === presetId)
}
