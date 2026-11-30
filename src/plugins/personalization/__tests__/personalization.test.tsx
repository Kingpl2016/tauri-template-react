import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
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
    usePersonalizationStore.getState().resetConfig()
  })

  afterEach(async () => {
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    clearPersonalizationFromDocument()
  })

  it('registers exclusively as a right-sidebar panel without polluting settings dialog or activity rail', async () => {
    await registerPlugin({
      ...personalizationPlugin,
      id: 'personalization',
      name: 'Personalization',
      version: '1.0.0',
    })

    const pluginState = usePluginStore.getState()
    expect(
      pluginState.pages['right-sidebar'].some(
        p => p.key === 'personalization:studio'
      )
    ).toBe(true)
    expect(pluginState.preferencePanes).toHaveLength(0)
    expect(pluginState.activityItems).toHaveLength(0)
  })

  it('injects theme pack, custom HEX accent, typography, radius, and reduced motion into document', () => {
    usePersonalizationStore.getState().updateConfig({
      themePack: 'tokyo-night',
      customAccentHex: '#0ea5e9',
      customUiFont: 'LXGW WenKai',
      fontSizePx: 14,
      lineHeightScale: 1.7,
      borderRadiusPx: 6,
      surfaceStyle: 'glass',
      shadowLevel: 'elevated',
      borderContrast: 'strong',
      reducedMotion: true,
    })

    const styleEl = document.getElementById(PERSONALIZATION_STYLE_ID)
    expect(styleEl).not.toBeNull()
    expect(styleEl?.textContent).toContain('--brand: #0ea5e9;')
    expect(styleEl?.textContent).toContain('--radius: 6px;')
    expect(styleEl?.textContent).toContain('--app-line-height: 1.7;')
    expect(styleEl?.textContent).toContain("'LXGW WenKai'")
    expect(styleEl?.textContent).toContain('font-size: 14px;')
    expect(document.documentElement.dataset.reducedMotion).toBe('true')
    expect(document.documentElement.dataset.surfaceStyle).toBe('glass')
    expect(document.documentElement.dataset.shadowLevel).toBe('elevated')
    expect(document.documentElement.dataset.borderContrast).toBe('strong')
  })

  it('renders live preview and 4 segmented tabs in PersonalizationPanel', async () => {
    let capturedApp: Parameters<typeof PersonalizationPanel>[0]['app'] | null =
      null
    await registerPlugin({
      id: 'personalization-ui-test',
      name: 'Personalization UI Test',
      version: '1.0.0',
      setup(app) {
        capturedApp = app
        personalizationPlugin.setup(app)
      },
    })

    expect(capturedApp).not.toBeNull()
    if (!capturedApp) return

    render(<PersonalizationPanel app={capturedApp} />)
    expect(
      screen.getByTestId('personalization-live-preview')
    ).toBeInTheDocument()

    // Switch to Surface tab and toggle glass material
    const tabs = screen.getAllByRole('tab')
    const surfaceTab = tabs[2]
    expect(surfaceTab).toBeDefined()
    if (surfaceTab) {
      fireEvent.click(surfaceTab)
    }
    const glassBtn = screen.getByRole('radio', { name: /glass|微毛玻璃/i })
    fireEvent.click(glassBtn)
    expect(usePersonalizationStore.getState().config.surfaceStyle).toBe('glass')
  })

  it('exports, imports, validates, and resets portable JSON config', () => {
    const store = usePersonalizationStore.getState()
    store.updateConfig({
      themePack: 'nord',
      customAccentHex: '#10b981',
      borderRadiusPx: 12,
    })

    const exported = store.exportJson()
    store.resetConfig()
    expect(usePersonalizationStore.getState().config.themePack).toBe('default')

    const bad = store.importJson('not-valid-json')
    expect(bad.ok).toBe(false)

    const good = store.importJson(exported)
    expect(good.ok).toBe(true)
    expect(usePersonalizationStore.getState().config.themePack).toBe('nord')
    expect(usePersonalizationStore.getState().config.customAccentHex).toBe(
      '#10b981'
    )
    expect(usePersonalizationStore.getState().config.borderRadiusPx).toBe(12)
  })
})
