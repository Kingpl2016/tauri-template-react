import { act } from 'react'
import { listen } from '@tauri-apps/api/event'
import { render, screen, fireEvent } from '@/shared/test/test-utils'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useUIStore } from '@/core/store/ui-store'
import App from '../App'

// Tauri bindings are mocked globally in src/shared/test/setup.ts

describe('App', () => {
  beforeEach(() => {
    useUIStore.setState({
      leftSidebarVisible: true,
      rightSidebarVisible: false,
      focusMode: false,
      canvasStyle: 'floating',
      activitySection: 'workspace',
      commandPaletteOpen: false,
      preferencesOpen: false,
    })
  })

  it('renders starter workspace shell without demo content', () => {
    render(<App />)
    expect(screen.queryByRole('heading', { name: /hello world/i })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders title bar with window control buttons and command pill', () => {
    render(<App />)
    const titleBarButtons = screen
      .getAllByRole('button')
      .filter(
        button =>
          button.getAttribute('aria-label')?.includes('window') ||
          button.className.includes('window-control')
      )
    expect(titleBarButtons.length).toBeGreaterThan(0)

    const commandButtons = screen.getAllByRole('button', {
      name: /command palette/i,
    })
    const firstCommandButton = commandButtons[0]
    expect(firstCommandButton).toBeDefined()
    if (firstCommandButton) {
      fireEvent.click(firstCommandButton)
    }
    expect(useUIStore.getState().commandPaletteOpen).toBe(true)
  })

  it('toggles focus mode from title bar action', () => {
    render(<App />)
    const focusButton = screen.getByRole('button', {
      name: /enter focus mode/i,
    })
    fireEvent.click(focusButton)
    expect(useUIStore.getState().focusMode).toBe(true)
  })

  it('renders only a single settings button in the bottom-left activity rail', () => {
    render(<App />)
    const settingsButtons = screen.getAllByRole('button', {
      name: /settings|设置/i,
    })
    expect(settingsButtons).toHaveLength(1)
    expect(settingsButtons[0]?.closest('aside')).not.toBeNull()
  })

  it('does not render plugin count in the bottom-left status bar and renders top-left app icon without collapse button', () => {
    render(<App />)
    const footer = document.querySelector('footer')
    expect(footer).not.toBeNull()
    expect(footer?.textContent ?? '').not.toMatch(/plugins|个插件/i)
    const appIcon = document.querySelector('img[src="/icon-small.svg"]')
    expect(appIcon).not.toBeNull()
    const brandHero = document.querySelector('img[src="/Icon.svg"]')
    expect(brandHero).not.toBeNull()
    expect(
      screen.queryByRole('button', {
        name: /左侧边栏|left sidebar/i,
      })
    ).toBeNull()
  })

  it('activates Stage-2 boot-reveal animation attribute when app:boot-reveal fires', () => {
    let revealHandler: (() => void) | undefined
    vi.mocked(listen).mockImplementation(async (eventName, handler) => {
      if (eventName === 'app:boot-reveal') {
        revealHandler = () => (handler as (event: unknown) => void)({})
      }
      return () => undefined
    })

    render(<App />)
    expect(revealHandler).toBeDefined()

    act(() => {
      revealHandler?.()
    })

    expect(document.querySelector('[data-boot-reveal="true"]')).not.toBeNull()
  })
})
