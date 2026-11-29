import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { Settings } from 'lucide-react'
import { definePlugin } from '@/core/plugin-api'
import {
  PluginSlot,
  initializePlugins,
  pluginEventBus,
  registerPlugin,
  setPluginEnabled,
  unregisterPlugin,
  usePluginStore,
} from '../index'
import { executeCommand } from '@/core/commands/registry'

function FirstWidget() {
  return <div>First Widget</div>
}

function SecondWidget() {
  return <div>Second Widget</div>
}

function CustomPrefPane() {
  return <div>Custom Pref Pane</div>
}

function BrokenWidget(): React.ReactNode {
  throw new Error('Boom inside plugin')
}

describe('Plugin runtime', () => {
  beforeEach(async () => {
    pluginEventBus.clear()
    const ids = Object.keys(usePluginStore.getState().records)
    for (const id of ids) {
      await unregisterPlugin(id)
    }
  })

  it('registers slot contributions sorted by order and cleans up on unregister', async () => {
    await registerPlugin({
      id: 'plugin-a',
      name: 'Plugin A',
      version: '1.0.0',
      setup(app) {
        app.ui.slot('main-content', SecondWidget, { order: 20 })
      },
    })

    await registerPlugin({
      id: 'plugin-b',
      name: 'Plugin B',
      version: '1.0.0',
      setup(app) {
        app.ui.slot('main-content', FirstWidget, { order: 10 })
      },
    })

    const { rerender } = render(<PluginSlot name="main-content" />)
    const items = screen.getAllByText(/Widget/)
    expect(items.map(el => el.textContent)).toEqual([
      'First Widget',
      'Second Widget',
    ])

    await unregisterPlugin('plugin-a')
    rerender(<PluginSlot name="main-content" />)
    expect(screen.queryByText('Second Widget')).toBeNull()
    expect(screen.getByText('First Widget')).toBeInTheDocument()
  })

  it('registers commands + shortcuts, settings, events, and disposes cleanly', async () => {
    let disposed = false
    const onPing = vi.fn()

    await registerPlugin({
      id: 'ext-plugin',
      name: 'Ext Plugin',
      version: '1.0.0',
      setup(app) {
        app.commands.add('ext.ping', 'Ping', onPing, {
          shortcut: 'mod+shift+x',
        })
        app.ui.settings('Ext Settings', CustomPrefPane, {
          id: 'ext-pane',
          icon: Settings,
        })
        app.events.on('ext:event', val => {
          expect(val).toBe('ok')
        })
        app.events.emit('ext:event', 'ok')
      },
      dispose() {
        disposed = true
      },
    })

    expect(usePluginStore.getState().preferencePanes).toHaveLength(1)
    expect(usePluginStore.getState().shortcuts).toHaveLength(1)

    const cmdResult = await executeCommand('ext.ping', {
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    })
    expect(cmdResult.success).toBe(true)
    expect(onPing).toHaveBeenCalledTimes(1)

    await unregisterPlugin('ext-plugin')

    expect(disposed).toBe(true)
    expect(usePluginStore.getState().preferencePanes).toHaveLength(0)
    expect(usePluginStore.getState().shortcuts).toHaveLength(0)

    const afterResult = await executeCommand('ext.ping', {
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    })
    expect(afterResult.success).toBe(false)
  })

  it('mounts framework-agnostic DOM views via app.ui.mount', async () => {
    const cleanup = vi.fn()
    await registerPlugin({
      id: 'native-mount-plugin',
      name: 'Native Mount',
      version: '1.0.0',
      setup(app) {
        app.ui.mount('left-sidebar', ({ container }) => {
          const el = document.createElement('span')
          el.textContent = 'Mounted without React'
          container.appendChild(el)
          return cleanup
        })
      },
    })

    const { unmount } = render(<PluginSlot name="left-sidebar" />)
    expect(screen.getByText('Mounted without React')).toBeInTheDocument()

    unmount()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('isolates rendering errors with PluginBoundary without crashing host', async () => {
    const errSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    await registerPlugin({
      id: 'broken-plugin',
      name: 'Broken',
      version: '1.0.0',
      setup(app) {
        app.ui.slot('main-content', BrokenWidget, { order: 1 })
      },
    })
    await registerPlugin({
      id: 'healthy-plugin',
      name: 'Healthy',
      version: '1.0.0',
      setup(app) {
        app.ui.slot('main-content', FirstWidget, { order: 2 })
      },
    })

    render(<PluginSlot name="main-content" />)
    expect(screen.getByText(/Plugin error: broken-plugin/)).toBeInTheDocument()
    expect(screen.getByText('First Widget')).toBeInTheDocument()

    errSpy.mockRestore()
  })

  it('supports lazy command activation and enable/disable toggling', async () => {
    const handler = vi.fn()
    const lazyLoad = vi.fn().mockResolvedValue(
      definePlugin(app => {
        app.commands.add('lazy.hello', 'Lazy Hello', handler)
      })
    )

    await initializePlugins([
      {
        manifest: {
          id: 'lazy-plugin',
          name: 'Lazy Plugin',
          version: '1.0.0',
          lazy: { onCommand: ['lazy.hello'] },
        },
        load: lazyLoad,
      },
    ])

    expect(lazyLoad).not.toHaveBeenCalled()
    expect(usePluginStore.getState().records['lazy-plugin']?.status).toBe(
      'discovered'
    )

    const result = await executeCommand('lazy.hello', {
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    })
    expect(result.success).toBe(true)
    expect(lazyLoad).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledTimes(1)

    await setPluginEnabled('lazy-plugin', false)
    await waitFor(() => {
      expect(usePluginStore.getState().records['lazy-plugin']?.status).toBe(
        'disabled'
      )
    })

    const disabledResult = await executeCommand('lazy.hello', {
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    })
    expect(disabledResult.success).toBe(false)
  })
})
