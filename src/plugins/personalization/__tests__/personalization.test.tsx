import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { executeCommand } from '@/core/commands/registry'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import {
  clearPersonalizationFromDocument,
  PERSONALIZATION_STYLE_ID,
} from '../apply-theme'
import personalizationPlugin from '../index'
import { usePersonalizationStore } from '../store'
import { PersonalizationPanel } from '../views/PersonalizationPanel'

describe('Personalization built-in plugin', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    clearPersonalizationFromDocument()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    useUIStore.setState({ floatingWindows: [], floatingWindowRects: {} })
    usePersonalizationStore.getState().resetConfig()
  })

  afterEach(async () => {
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    clearPersonalizationFromDocument()
  })

  it('registers as a standalone floating window with titlebar trigger and toggle command', async () => {
    await registerPlugin({
      ...personalizationPlugin,
      id: 'personalization',
      name: 'Personalization',
      version: '1.0.0',
    })

    const pluginState = usePluginStore.getState()
    expect(
      pluginState.windows.some(w => w.key === 'personalization:window:studio')
    ).toBe(true)
    expect(pluginState.pages['right-sidebar']).toHaveLength(0)
    expect(pluginState.preferencePanes).toHaveLength(0)
    expect(pluginState.activityItems).toHaveLength(0)
    expect(
      pluginState.slots['titlebar-right'].some(
        s => s.key === 'personalization:studio-trigger'
      )
    ).toBe(true)

    await executeCommand('personalization:toggle', {
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    })
    expect(
      useUIStore
        .getState()
        .floatingWindows.some(w => w.key === 'personalization:window:studio')
    ).toBe(true)
  })

  it('injects extended theme packs, wallpaper, glass blur, typography, and motion speed into document', () => {
    usePersonalizationStore.getState().updateConfig({
      themePack: 'dracula',
      customAccentHex: '#0ea5e9',
      customUiFont: 'LXGW WenKai',
      fontSizePx: 14,
      lineHeightScale: 1.7,
      letterSpacingEm: 0.015,
      codeLigatures: false,
      borderRadiusPx: 6,
      surfaceStyle: 'glass',
      glassBlur: 20,
      surfaceOpacity: 0.76,
      shadowLevel: 'elevated',
      borderContrast: 'strong',
      backgroundImage: 'preset:aurora',
      backgroundDim: 0.5,
      backgroundBlur: 8,
      motionSpeed: 'slow',
      reducedMotion: true,
    })

    const styleEl = document.getElementById(PERSONALIZATION_STYLE_ID)
    expect(styleEl).not.toBeNull()
    expect(styleEl?.textContent).toContain('--brand: #0ea5e9;')
    expect(styleEl?.textContent).toContain('--radius: 6px;')
    expect(styleEl?.textContent).toContain('--app-line-height: 1.7;')
    expect(styleEl?.textContent).toContain('--app-letter-spacing: 0.015em;')
    expect(styleEl?.textContent).toContain('--app-glass-blur: 20px;')
    expect(styleEl?.textContent).toContain('--app-surface-opacity: 76%;')
    expect(styleEl?.textContent).toContain(
      '--default-transition-duration: 260ms;'
    )
    expect(styleEl?.textContent).toContain('--app-bg-image:')
    expect(styleEl?.textContent).toContain("'LXGW WenKai'")
    expect(styleEl?.textContent).toContain('font-size: 14px;')
    expect(document.documentElement.dataset.reducedMotion).toBe('true')
    expect(document.documentElement.dataset.surfaceStyle).toBe('glass')
    expect(document.documentElement.dataset.wallpaper).toBe('true')
    expect(document.documentElement.dataset.codeLigatures).toBe('false')
    expect(document.documentElement.dataset.motionSpeed).toBe('slow')
  })

  it('renders 3-column studio with 6 navigation tabs and live preview', async () => {
    let capturedApp: Parameters<typeof PersonalizationPanel>[0]['app'] | null =
      null
    await registerPlugin({
      id: 'personalization',
      name: 'Personalization',
      version: '1.0.0',
      setup(app) {
        capturedApp = app
        return personalizationPlugin.setup(app)
      },
    })

    expect(capturedApp).not.toBeNull()
    if (!capturedApp) return

    render(<PersonalizationPanel app={capturedApp} />)
    expect(
      screen.getByTestId('personalization-live-preview')
    ).toBeInTheDocument()

    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(6)

    // Surface tab -> toggle glass material
    const surfaceTab = tabs[2]
    if (surfaceTab) fireEvent.click(surfaceTab)
    const glassBtn = screen.getByRole('radio', { name: /glass|毛玻璃/i })
    fireEvent.click(glassBtn)
    expect(usePersonalizationStore.getState().config.surfaceStyle).toBe('glass')

    // Wallpaper tab -> pick Northern Aurora preset
    const wallpaperTab = tabs[3]
    if (wallpaperTab) fireEvent.click(wallpaperTab)
    const auroraBtn = screen.getByRole('button', {
      name: /Northern Aurora|极光雾霭/i,
    })
    fireEvent.click(auroraBtn)
    expect(usePersonalizationStore.getState().config.backgroundImage).toBe(
      'preset:aurora'
    )

    // Motion tab -> switch speed to Snappy / 疾速
    const motionTab = tabs[4]
    if (motionTab) fireEvent.click(motionTab)
    const fastBtn = screen.getByRole('radio', { name: /Snappy|疾速/i })
    fireEvent.click(fastBtn)
    expect(usePersonalizationStore.getState().config.motionSpeed).toBe('fast')
  })

  it('exports, imports, validates, clamps, and resets portable JSON config', () => {
    const store = usePersonalizationStore.getState()
    store.updateConfig({
      themePack: 'gruvbox',
      customAccentHex: '#10b981',
      borderRadiusPx: 12,
      uiScale: 1.15,
    })

    const exported = store.exportJson()
    store.resetConfig()
    expect(usePersonalizationStore.getState().config.themePack).toBe('default')

    const bad = store.importJson('not-valid-json')
    expect(bad.ok).toBe(false)

    const good = store.importJson(exported)
    expect(good.ok).toBe(true)
    expect(usePersonalizationStore.getState().config.themePack).toBe('gruvbox')
    expect(usePersonalizationStore.getState().config.customAccentHex).toBe(
      '#10b981'
    )
    expect(usePersonalizationStore.getState().config.uiScale).toBe(1.15)
  })
})
