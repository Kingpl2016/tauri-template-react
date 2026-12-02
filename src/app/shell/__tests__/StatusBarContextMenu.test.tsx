import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Sparkles } from 'lucide-react'
import type { PluginApp } from '@/core/plugin-api'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { ContextMenuHost } from '../ContextMenuHost'
import { StatusBar } from '../StatusBar'

describe('StatusBar & Plugin Context Menu', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    useUIStore.setState({
      activeContextMenu: null,
      statusBarVisible: true,
      statusBarLanguageVisible: true,
      statusBarHintsVisible: true,
      hiddenStatusBarPluginKeys: [],
      leftSidebarVisible: true,
      bottomPanelVisible: false,
      rightSidebarVisible: false,
    })
  })

  it('opens StatusBar context menu, toggles built-in & plugin slot visibility, and runs plugin statusBarMenu items', async () => {
    const onPluginMenuClick = vi.fn()

    await registerPlugin({
      id: 'telemetry-demo',
      name: 'Telemetry Demo',
      version: '1.0.0',
      setup(app) {
        app.ui.slot(
          'statusbar-left',
          () => <span data-testid="telemetry-pill">CPU 12%</span>,
          { id: 'cpu', label: 'CPU Monitor' }
        )
        app.ui.statusBarMenu({
          id: 'sync-now',
          label: 'Sync Telemetry',
          icon: Sparkles,
          shortcut: 'mod+shift+y',
          checked: () => true,
          onSelect: onPluginMenuClick,
        })
      },
    })

    const { container } = render(
      <div>
        <StatusBar />
        <ContextMenuHost />
      </div>
    )

    expect(screen.getByTestId('telemetry-pill')).toBeInTheDocument()

    const footer = container.querySelector('footer')
    expect(footer).not.toBeNull()
    if (!footer) return

    // Right-click StatusBar -> opens themed context menu
    fireEvent.contextMenu(footer, { clientX: 420, clientY: 780 })
    expect(screen.getByTestId('app-context-menu')).toBeInTheDocument()

    // Toggle plugin statusbar slot off via menuitemcheckbox
    const cpuToggle = screen.getByRole('menuitemcheckbox', {
      name: 'CPU Monitor',
    })
    expect(cpuToggle).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(cpuToggle)
    expect(screen.queryByTestId('telemetry-pill')).toBeNull()

    // Re-open menu and invoke plugin-contributed statusBarMenu action
    fireEvent.contextMenu(footer, { clientX: 420, clientY: 780 })
    const syncAction = screen.getByRole('menuitemcheckbox', {
      name: /Sync Telemetry/,
    })
    fireEvent.click(syncAction)
    expect(onPluginMenuClick).toHaveBeenCalledTimes(1)

    // Unregistering plugin removes its statusBarMenu contribution cleanly
    await unregisterPlugin('telemetry-demo')
    expect(usePluginStore.getState().statusBarMenuItems).toHaveLength(0)
  })

  it('lets plugins pop up custom context menus via app.ui.showContextMenu without triggering outer StatusBar menu', async () => {
    const onCustomAction = vi.fn()
    let capturedApp: PluginApp | null = null

    await registerPlugin({
      id: 'custom-ctx-plugin',
      name: 'Custom Ctx Plugin',
      version: '1.0.0',
      setup(app) {
        capturedApp = app
        app.ui.slot(
          'statusbar-left',
          () => (
            <button
              type="button"
              data-testid="custom-ctx-btn"
              onContextMenu={e => {
                e.preventDefault()
                app.ui.showContextMenu(
                  [
                    {
                      id: 'inspect',
                      label: 'Inspect Node',
                      onSelect: onCustomAction,
                    },
                  ],
                  { x: e.clientX, y: e.clientY }
                )
              }}
            >
              Node Ready
            </button>
          ),
          { id: 'node' }
        )
      },
    })

    expect(capturedApp).not.toBeNull()

    render(
      <div>
        <StatusBar />
        <ContextMenuHost />
      </div>
    )

    fireEvent.contextMenu(screen.getByTestId('custom-ctx-btn'), {
      clientX: 120,
      clientY: 780,
    })

    // Custom plugin menu item appears; StatusBar's built-in "Hide Status Bar" does not
    const inspectItem = screen.getByRole('menuitem', { name: 'Inspect Node' })
    expect(inspectItem).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: /Hide Status Bar|隐藏状态栏/i })
    ).toBeNull()

    fireEvent.click(inspectItem)
    expect(onCustomAction).toHaveBeenCalledTimes(1)
  })
})
