import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Palette, Sparkles } from 'lucide-react'
import {
  openPluginWindow,
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { FloatingWindowHost } from '../floating-window/FloatingWindowHost'

function AlphaWindowBody() {
  return <div data-testid="alpha-window-body">Alpha Content</div>
}

function BetaWindowBody() {
  return <div data-testid="beta-window-body">Beta Content</div>
}

describe('FloatingWindowHost non-modal multi-window host', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    useUIStore.setState({
      floatingWindows: [],
      floatingWindowRects: {},
    })
  })

  it('renders multiple non-modal windows, brings clicked window to front, maximizes, and closes', async () => {
    await registerPlugin({
      id: 'win-demo',
      name: 'Window Demo',
      version: '1.0.0',
      setup(app) {
        app.ui.window({
          id: 'alpha',
          title: 'Alpha Studio',
          icon: Palette,
          defaultSize: { width: 520, height: 420 },
          view: AlphaWindowBody,
        })
        app.ui.window({
          id: 'beta',
          title: 'Beta Copilot',
          icon: Sparkles,
          placement: 'right',
          defaultSize: { width: 400, height: 480 },
          view: BetaWindowBody,
        })
      },
    })

    openPluginWindow('win-demo:window:alpha')
    openPluginWindow('win-demo:window:beta')

    render(<FloatingWindowHost />)

    expect(screen.getByTestId('alpha-window-body')).toBeInTheDocument()
    expect(screen.getByTestId('beta-window-body')).toBeInTheDocument()

    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(2)
    for (const dialog of dialogs) {
      expect(dialog).toHaveAttribute('aria-modal', 'false')
    }

    const alphaDialog = document.querySelector(
      '[data-floating-window="win-demo:window:alpha"]'
    ) as HTMLElement
    const betaDialog = document.querySelector(
      '[data-floating-window="win-demo:window:beta"]'
    ) as HTMLElement
    expect(betaDialog).toHaveAttribute('data-active', 'true')

    fireEvent.pointerDown(alphaDialog)
    expect(alphaDialog).toHaveAttribute('data-active', 'true')

    // Double-clicking header toggles maximize
    const alphaTitle = screen.getByText('Alpha Studio')
    fireEvent.doubleClick(alphaTitle)
    expect(
      useUIStore
        .getState()
        .floatingWindows.find(w => w.key === 'win-demo:window:alpha')?.maximized
    ).toBe(true)

    // Close Beta window
    const closeButtons = screen.getAllByRole('button', {
      name: /Close window|关闭窗口/i,
    })
    const closeBeta = closeButtons[1]
    if (closeBeta) fireEvent.click(closeBeta)
    expect(useUIStore.getState().floatingWindows.map(w => w.key)).toEqual([
      'win-demo:window:alpha',
    ])
  })
})
