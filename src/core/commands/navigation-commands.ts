import {
  Sidebar,
  PanelRight,
  PanelBottom,
  PanelLeftRightDashed,
  LayoutGrid,
  RotateCcw,
  Settings,
  Maximize2,
  Layers,
} from 'lucide-react'
import { useUIStore } from '@/core/store/ui-store'
import type { AppCommand } from './types'

export const navigationCommands: AppCommand[] = [
  {
    id: 'show-left-sidebar',
    labelKey: 'commands.showLeftSidebar.label',
    descriptionKey: 'commands.showLeftSidebar.description',
    icon: Sidebar,
    group: 'navigation',
    shortcut: '⌘+1',
    keywords: ['sidebar', 'left', 'panel', 'show'],

    execute: () => {
      useUIStore.getState().setLeftSidebarVisible(true)
    },

    isAvailable: () => !useUIStore.getState().leftSidebarVisible,
  },

  {
    id: 'hide-left-sidebar',
    labelKey: 'commands.hideLeftSidebar.label',
    descriptionKey: 'commands.hideLeftSidebar.description',
    icon: Sidebar,
    group: 'navigation',
    shortcut: '⌘+1',
    keywords: ['sidebar', 'left', 'panel', 'hide'],

    execute: () => {
      useUIStore.getState().setLeftSidebarVisible(false)
    },

    isAvailable: () => useUIStore.getState().leftSidebarVisible,
  },

  {
    id: 'show-right-sidebar',
    labelKey: 'commands.showRightSidebar.label',
    descriptionKey: 'commands.showRightSidebar.description',
    icon: PanelRight,
    group: 'navigation',
    shortcut: '⌘+2',
    keywords: ['sidebar', 'right', 'panel', 'show'],

    execute: () => {
      useUIStore.getState().setRightSidebarVisible(true)
    },

    isAvailable: () => !useUIStore.getState().rightSidebarVisible,
  },

  {
    id: 'hide-right-sidebar',
    labelKey: 'commands.hideRightSidebar.label',
    descriptionKey: 'commands.hideRightSidebar.description',
    icon: PanelRight,
    group: 'navigation',
    shortcut: '⌘+2',
    keywords: ['sidebar', 'right', 'panel', 'hide'],

    execute: () => {
      useUIStore.getState().setRightSidebarVisible(false)
    },

    isAvailable: () => useUIStore.getState().rightSidebarVisible,
  },

  {
    id: 'toggle-bottom-panel',
    labelKey: 'commands.toggleBottomPanel.label',
    descriptionKey: 'commands.toggleBottomPanel.description',
    icon: PanelBottom,
    group: 'navigation',
    shortcut: '⌘+J',
    keywords: ['bottom', 'panel', 'output', 'console', 'terminal', 'layout'],

    execute: () => {
      useUIStore.getState().toggleBottomPanel()
    },
  },

  {
    id: 'toggle-primary-sidebar-position',
    labelKey: 'commands.togglePrimarySideBarPosition.label',
    descriptionKey: 'commands.togglePrimarySideBarPosition.description',
    icon: PanelLeftRightDashed,
    group: 'navigation',
    keywords: ['sidebar', 'position', 'left', 'right', 'swap', 'layout'],

    execute: () => {
      useUIStore.getState().togglePrimarySideBarPosition()
    },
  },

  {
    id: 'cycle-activity-bar-position',
    labelKey: 'commands.cycleActivityBarPosition.label',
    descriptionKey: 'commands.cycleActivityBarPosition.description',
    icon: LayoutGrid,
    group: 'navigation',
    keywords: ['activity', 'rail', 'bar', 'top', 'side', 'hidden', 'layout'],

    execute: () => {
      useUIStore.getState().cycleActivityBarPosition()
    },
  },

  {
    id: 'cycle-left-nav-mode',
    labelKey: 'commands.cycleLeftNavMode.label',
    descriptionKey: 'commands.cycleLeftNavMode.description',
    icon: Sidebar,
    group: 'navigation',
    keywords: [
      'sidebar',
      'menu',
      'tree',
      'compact',
      'dual',
      'navigation',
      'layout',
    ],

    execute: () => {
      useUIStore.getState().cycleLeftNavMode()
    },
  },

  {
    id: 'toggle-status-bar',
    labelKey: 'commands.toggleStatusBar.label',
    descriptionKey: 'commands.toggleStatusBar.description',
    icon: LayoutGrid,
    group: 'navigation',
    keywords: ['status', 'statusbar', 'footer', 'layout'],

    execute: () => {
      useUIStore.getState().toggleStatusBar()
    },
  },

  {
    id: 'reset-workbench-layout',
    labelKey: 'commands.resetWorkbenchLayout.label',
    descriptionKey: 'commands.resetWorkbenchLayout.description',
    icon: RotateCcw,
    group: 'navigation',
    keywords: ['reset', 'layout', 'default', 'restore', 'workbench'],

    execute: () => {
      useUIStore.getState().resetWorkbenchLayout()
    },
  },

  {
    id: 'toggle-focus-mode',
    labelKey: 'commands.toggleFocusMode.label',
    descriptionKey: 'commands.toggleFocusMode.description',
    icon: Maximize2,
    group: 'navigation',
    shortcut: '⌘+\\',
    keywords: ['focus', 'zen', 'distraction', 'workspace'],

    execute: () => {
      useUIStore.getState().toggleFocusMode()
    },
  },

  {
    id: 'toggle-canvas-style',
    labelKey: 'commands.toggleCanvasStyle.label',
    descriptionKey: 'commands.toggleCanvasStyle.description',
    icon: Layers,
    group: 'navigation',
    keywords: ['canvas', 'floating', 'flush', 'layout', 'style'],

    execute: () => {
      useUIStore.getState().toggleCanvasStyle()
    },
  },

  {
    id: 'open-preferences',
    labelKey: 'commands.openPreferences.label',
    descriptionKey: 'commands.openPreferences.description',
    icon: Settings,
    group: 'settings',
    shortcut: '⌘+,',
    keywords: ['preferences', 'settings', 'config', 'options'],

    execute: context => {
      context.openPreferences()
    },
  },
]
