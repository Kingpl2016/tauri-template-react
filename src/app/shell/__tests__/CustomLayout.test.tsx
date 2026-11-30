import { describe, it, expect, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Sparkles } from 'lucide-react'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { BottomPanel } from '../BottomPanel'
import { CompactNavRail } from '../CompactNavRail'
import { LeftSideBar } from '../LeftSideBar'
import { WorkspaceLayoutPopover } from '../titlebar/WorkspaceLayoutPopover'

function SampleToolPane() {
  return <div data-testid="sample-tool-pane">Sample Movable Tool</div>
}

describe('VS Code-style Custom Layout & Cross-Zone View Movement', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    useUIStore.getState().resetWorkbenchLayout()
  })

  it('switches layout presets, saves custom presets, and toggles layout regions', async () => {
    render(<WorkspaceLayoutPopover />)

    fireEvent.click(screen.getByTestId('workspace-layout-trigger'))

    // Apply VS Code preset -> bottom panel opens & flush canvas style
    fireEvent.click(await screen.findByRole('button', { name: 'VS Code' }))
    expect(useUIStore.getState().activeLayoutPresetId).toBe('vscode')
    expect(useUIStore.getState().bottomPanelVisible).toBe(true)
    expect(useUIStore.getState().canvasStyle).toBe('flush')

    // Swap primary sidebar to right & set activity bar to top
    useUIStore.getState().setPrimarySideBarPosition('right')
    useUIStore.getState().setActivityBarPosition('top')
    useUIStore.getState().setBottomPanelAlignment('justify')
    useUIStore.getState().setLeftNavMode('tree')

    const saved = useUIStore.getState().saveCustomLayoutPreset('My Coding Flow')
    expect(saved.name).toBe('My Coding Flow')
    expect(saved.layout.leftNavMode).toBe('tree')
    expect(useUIStore.getState().customLayoutPresets).toHaveLength(1)

    // Reset layout -> back to studio defaults
    useUIStore.getState().resetWorkbenchLayout()
    expect(useUIStore.getState().activeLayoutPresetId).toBe('studio')
    expect(useUIStore.getState().primarySideBarPosition).toBe('left')
    expect(useUIStore.getState().activityBarPosition).toBe('side')
    expect(useUIStore.getState().leftNavMode).toBe('dual')

    // Re-apply custom preset -> restores saved configuration
    useUIStore.getState().applyLayoutPreset(saved.id)
    expect(useUIStore.getState().primarySideBarPosition).toBe('right')
    expect(useUIStore.getState().activityBarPosition).toBe('top')
    expect(useUIStore.getState().bottomPanelAlignment).toBe('justify')
    expect(useUIStore.getState().leftNavMode).toBe('tree')
  })

  it('adapts left sidebar to tree and compact multi-menu modes including plugin menus', async () => {
    await registerPlugin({
      id: 'nav-plugin',
      name: 'Nav Plugin',
      version: '1.0.0',
      setup(app) {
        app.ui.menu({
          id: 'reports',
          label: 'Reports',
          group: 'Analytics',
          order: 10,
        })
        app.ui.menu({
          id: 'daily-report',
          label: 'Daily Summary',
          group: 'Analytics',
          parentId: 'reports',
          order: 20,
        })
      },
    })

    // Tree mode renders grouped collapsible navigation & nested plugin menu
    useUIStore.getState().setLeftNavMode('tree')
    const { unmount } = render(<LeftSideBar />)
    expect(screen.getByText('Analytics')).toBeInTheDocument()
    const reportsBtn = screen.getByRole('button', { name: /Reports/i })
    expect(reportsBtn).toBeInTheDocument()
    fireEvent.click(reportsBtn)
    expect(screen.getByText('Daily Summary')).toBeInTheDocument()
    unmount()

    // Compact mode renders icon rail and opens multi-level submenu in Popover
    useUIStore.getState().setLeftNavMode('compact')
    render(<CompactNavRail />)
    const analyticsTrigger = screen.getByRole('button', { name: 'Analytics' })
    fireEvent.click(analyticsTrigger)
    expect(await screen.findByText('Daily Summary')).toBeInTheDocument()
  })

  it('moves plugin views between right-sidebar, bottom-panel, and left-sidebar', async () => {
    await registerPlugin({
      id: 'movable-plugin',
      name: 'Movable Plugin',
      version: '1.0.0',
      setup(app) {
        app.ui.page('right-sidebar', {
          id: 'tool',
          title: 'Movable Tool',
          icon: Sparkles,
          view: SampleToolPane,
        })
      },
    })

    // Move from right-sidebar -> bottom-panel
    useUIStore.getState().moveViewToZone('movable-plugin:tool', 'bottom-panel')
    expect(useUIStore.getState().bottomPanelVisible).toBe(true)
    expect(useUIStore.getState().viewLocations['movable-plugin:tool']).toBe(
      'bottom-panel'
    )

    const { unmount } = render(<BottomPanel />)
    expect(screen.getByTestId('sample-tool-pane')).toBeInTheDocument()
    unmount()

    // Move from bottom-panel -> left-sidebar
    useUIStore.getState().moveViewToZone('movable-plugin:tool', 'left-sidebar')
    expect(useUIStore.getState().leftSidebarVisible).toBe(true)

    render(<LeftSideBar />)
    expect(screen.getByTestId('sample-tool-pane')).toBeInTheDocument()

    // Reset view locations
    useUIStore.getState().resetViewLocations()
    expect(useUIStore.getState().viewLocations).toEqual({})
  })
})
