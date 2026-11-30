import { describe, it, expect, beforeEach } from 'vitest'
import { useUIStore } from '../ui-store'

describe('UIStore', () => {
  beforeEach(() => {
    // Reset store state before each test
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

  it('has correct initial state', () => {
    const state = useUIStore.getState()
    expect(state.leftSidebarVisible).toBe(true)
    expect(state.leftNavMode).toBe('dual')
    expect(state.rightSidebarVisible).toBe(false)
    expect(state.focusMode).toBe(false)
    expect(state.canvasStyle).toBe('floating')
    expect(state.activitySection).toBe('workspace')
    expect(state.commandPaletteOpen).toBe(false)
    expect(state.preferencesOpen).toBe(false)
  })

  it('toggles left sidebar visibility', () => {
    const { toggleLeftSidebar } = useUIStore.getState()

    toggleLeftSidebar()
    expect(useUIStore.getState().leftSidebarVisible).toBe(false)

    toggleLeftSidebar()
    expect(useUIStore.getState().leftSidebarVisible).toBe(true)
  })

  it('sets left sidebar visibility directly', () => {
    const { setLeftSidebarVisible } = useUIStore.getState()

    setLeftSidebarVisible(false)
    expect(useUIStore.getState().leftSidebarVisible).toBe(false)

    setLeftSidebarVisible(true)
    expect(useUIStore.getState().leftSidebarVisible).toBe(true)
  })

  it('toggles preferences dialog', () => {
    const { togglePreferences } = useUIStore.getState()

    togglePreferences()
    expect(useUIStore.getState().preferencesOpen).toBe(true)

    togglePreferences()
    expect(useUIStore.getState().preferencesOpen).toBe(false)
  })

  it('toggles command palette', () => {
    const { toggleCommandPalette } = useUIStore.getState()

    toggleCommandPalette()
    expect(useUIStore.getState().commandPaletteOpen).toBe(true)

    toggleCommandPalette()
    expect(useUIStore.getState().commandPaletteOpen).toBe(false)
  })

  it('toggles focus mode and exits focus mode when opening a sidebar', () => {
    const { toggleFocusMode, toggleLeftSidebar, setRightSidebarVisible } =
      useUIStore.getState()

    toggleFocusMode()
    expect(useUIStore.getState().focusMode).toBe(true)

    toggleLeftSidebar()
    expect(useUIStore.getState().focusMode).toBe(false)
    expect(useUIStore.getState().leftSidebarVisible).toBe(true)

    toggleFocusMode()
    setRightSidebarVisible(true)
    expect(useUIStore.getState().focusMode).toBe(false)
    expect(useUIStore.getState().rightSidebarVisible).toBe(true)
  })

  it('switches canvas style, accent color, density, preferences tab, and activity section', () => {
    const {
      toggleCanvasStyle,
      setActivitySection,
      openPreferences,
      setAccentColor,
      setUiDensity,
    } = useUIStore.getState()

    toggleCanvasStyle()
    expect(useUIStore.getState().canvasStyle).toBe('flush')

    toggleCanvasStyle()
    expect(useUIStore.getState().canvasStyle).toBe('floating')

    setActivitySection('plugins')
    expect(useUIStore.getState().activitySection).toBe('plugins')
    expect(useUIStore.getState().leftSidebarVisible).toBe(true)

    openPreferences('plugins')
    expect(useUIStore.getState().preferencesOpen).toBe(true)
    expect(useUIStore.getState().preferencesTab).toBe('plugins')

    setAccentColor('emerald')
    expect(useUIStore.getState().accentColor).toBe('emerald')

    setUiDensity('compact')
    expect(useUIStore.getState().uiDensity).toBe('compact')
  })

  it('supports VS Code layout controls and multi-select right panes', () => {
    const store = useUIStore.getState()

    store.toggleBottomPanel()
    expect(useUIStore.getState().bottomPanelVisible).toBe(true)

    store.setBottomPanelAlignment('justify')
    expect(useUIStore.getState().bottomPanelAlignment).toBe('justify')

    store.togglePrimarySideBarPosition()
    expect(useUIStore.getState().primarySideBarPosition).toBe('right')

    store.cycleActivityBarPosition()
    expect(useUIStore.getState().activityBarPosition).toBe('top')

    store.cycleLeftNavMode()
    expect(useUIStore.getState().leftNavMode).toBe('tree')
    store.cycleLeftNavMode()
    expect(useUIStore.getState().leftNavMode).toBe('compact')
    store.cycleLeftNavMode()
    expect(useUIStore.getState().leftNavMode).toBe('dual')

    store.toggleRightPaneByKey('personalization:studio')
    expect(useUIStore.getState().rightSidebarVisible).toBe(true)
    expect(useUIStore.getState().rightDockPanes).toHaveLength(1)

    store.toggleRightPaneByKey('personalization:studio')
    expect(useUIStore.getState().rightDockPanes).toHaveLength(0)
    expect(useUIStore.getState().rightSidebarVisible).toBe(false)
  })
})
