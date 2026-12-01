import { useState } from 'react'
import { describe, it, expect, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Layers, Sparkles } from 'lucide-react'
import type { PluginPageViewProps } from '@/core/plugin-api'
import {
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  unregisterPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { normalizePersistedWorkbenchLayout } from '@/core/services/layout-config'
import { useUIStore } from '@/core/store/ui-store'
import { FloatingPaneHost } from '../FloatingPaneHost'
import { RightSideBar } from '../RightSideBar'
import { RightPanelsPopover } from '../titlebar/RightPanelsPopover'

function StatefulDraftPane({ instanceId }: PluginPageViewProps) {
  const [draft, setDraft] = useState('')
  return (
    <div>
      <div data-testid={`pane-instance-${instanceId ?? 'none'}`}>
        Draft Pane ({instanceId})
      </div>
      <input
        aria-label={`draft-${instanceId ?? 'none'}`}
        value={draft}
        onChange={e => setDraft(e.target.value)}
      />
    </div>
  )
}

function SelectionInspectorPane() {
  return <div data-testid="selection-inspector">Layer Properties</div>
}

describe('RightDock multi-select panel container', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    pluginEventBus.clear()
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    for (const id of Object.keys(usePluginStore.getState().records)) {
      await unregisterPlugin(id)
    }
    useUIStore.setState({
      rightSidebarVisible: true,
      rightDockMode: 'tabs',
      rightDockPanes: [],
      rightDockActiveInstanceId: null,
      viewLocations: {},
      floatingModalPageKeys: [],
      focusMode: false,
    })
  })

  it('preserves state with Keep-Alive when switching tabs in tabs mode', async () => {
    await registerPlugin({
      id: 'draft-plugin',
      name: 'Draft Plugin',
      version: '1.0.0',
      setup(app) {
        app.ui.page('right-sidebar', {
          id: 'draft',
          title: 'Drafts',
          icon: Sparkles,
          keepAlive: true,
          allowMultiple: true,
          view: StatefulDraftPane,
        })
        app.ui.page('right-sidebar', {
          id: 'props',
          title: 'Properties',
          icon: Layers,
          keepAlive: true,
          view: SelectionInspectorPane,
        })
      },
    })

    const paneAId = useUIStore.getState().openRightPane('draft-plugin:draft')
    const paneBId = useUIStore.getState().openRightPane('draft-plugin:props')
    useUIStore.getState().setRightDockActiveInstance(paneAId)

    render(<RightSideBar />)

    const input = screen.getByLabelText(`draft-${paneAId}`)
    fireEvent.change(input, { target: { value: 'unsaved prompt' } })
    expect(input).toHaveValue('unsaved prompt')

    useUIStore.getState().setRightDockActiveInstance(paneBId)
    await waitFor(() => {
      expect(input.closest('[aria-hidden="true"]')).not.toBeNull()
    })

    useUIStore.getState().setRightDockActiveInstance(paneAId)
    await waitFor(() => {
      expect(screen.getByLabelText(`draft-${paneAId}`)).toHaveValue(
        'unsaved prompt'
      )
    })
  })

  it('renders multiple panes simultaneously in split mode and supports duplicating allowMultiple panels', async () => {
    await registerPlugin({
      id: 'multi-plugin',
      name: 'Multi Plugin',
      version: '1.0.0',
      setup(app) {
        app.ui.page('right-sidebar', {
          id: 'multi',
          title: 'Multi View',
          icon: Sparkles,
          allowMultiple: true,
          view: StatefulDraftPane,
        })
      },
    })

    const firstId = useUIStore.getState().openRightPane('multi-plugin:multi')
    const secondId = useUIStore
      .getState()
      .openRightPane('multi-plugin:multi', { split: true, duplicate: true })

    expect(firstId).not.toBe(secondId)
    expect(useUIStore.getState().rightDockMode).toBe('split')

    render(<RightSideBar />)

    expect(screen.getByTestId(`pane-instance-${firstId}`)).toBeInTheDocument()
    expect(screen.getByTestId(`pane-instance-${secondId}`)).toBeInTheDocument()
  })

  it('multi-selects right panels from top-right dropdown and auto-hides when all unchecked', async () => {
    await registerPlugin({
      id: 'multi-select-demo',
      name: 'Multi Select Demo',
      version: '1.0.0',
      setup(app) {
        app.ui.page('right-sidebar', {
          id: 'panel-a',
          title: 'Panel Alpha',
          icon: Sparkles,
          view: StatefulDraftPane,
        })
        app.ui.page('right-sidebar', {
          id: 'panel-b',
          title: 'Panel Beta',
          icon: Layers,
          whenSelection: ['layer'],
          autoFocusOnSelection: true,
          view: SelectionInspectorPane,
        })
      },
    })

    useUIStore.setState({
      rightSidebarVisible: false,
      rightDockPanes: [],
      rightDockActiveInstanceId: null,
    })

    render(
      <div>
        <RightPanelsPopover />
        <RightSideBar />
        <FloatingPaneHost />
      </div>
    )

    // Open top-right Panels dropdown and check Panel Alpha & Panel Beta
    fireEvent.click(screen.getByTestId('right-panels-trigger'))
    const alphaToggle = await screen.findByRole('menuitemcheckbox', {
      name: /Panel Alpha/i,
    })
    const betaToggle = await screen.findByRole('menuitemcheckbox', {
      name: /Panel Beta/i,
    })

    fireEvent.click(alphaToggle)
    expect(useUIStore.getState().rightSidebarVisible).toBe(true)
    expect(useUIStore.getState().rightDockPanes).toHaveLength(1)

    fireEvent.click(betaToggle)
    expect(useUIStore.getState().rightDockPanes).toHaveLength(2)
    expect(useUIStore.getState().rightDockMode).toBe('split')

    // Switch between columns & stack panel forms (drawer overlay mode removed)
    expect(screen.queryByRole('radio', { name: /drawer|抽屉/i })).toBeNull()
    const colsRadio = screen.getByRole('radio', { name: /columns|并排/i })
    fireEvent.click(colsRadio)
    expect(useUIStore.getState().rightDockMode).toBe('columns')

    const stackRadio = screen.getByRole('radio', { name: /stack|堆叠/i })
    fireEvent.click(stackRadio)
    expect(useUIStore.getState().rightDockMode).toBe('stack')

    // Pop out Panel Alpha to floating modal dialog & dock back
    const popoutAlpha = screen.getByRole('button', {
      name: /Pop out.*Panel Alpha|独立弹窗预览.*Panel Alpha/i,
    })
    fireEvent.click(popoutAlpha)
    expect(useUIStore.getState().floatingModalPageKeys).toContain(
      'multi-select-demo:panel-a'
    )
    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    const dockBackBtn = screen.getByRole('button', {
      name: /Dock back|停靠回右侧/i,
    })
    fireEvent.click(dockBackBtn)
    expect(useUIStore.getState().floatingModalPageKeys).toHaveLength(0)

    // Reopen popover and uncheck both -> right sidebar collapses automatically
    fireEvent.click(screen.getByTestId('right-panels-trigger'))
    const alphaToggle2 = await screen.findByRole('menuitemcheckbox', {
      name: /Panel Alpha/i,
    })
    const betaToggle2 = await screen.findByRole('menuitemcheckbox', {
      name: /Panel Beta/i,
    })
    fireEvent.click(alphaToggle2)
    expect(useUIStore.getState().rightDockPanes).toHaveLength(1)
    fireEvent.click(betaToggle2)
    expect(useUIStore.getState().rightDockPanes).toHaveLength(0)
    expect(useUIStore.getState().rightSidebarVisible).toBe(false)

    // Selection-driven auto-focus still opens matching right panel
    pluginStateChannel.set('shared:workspace:selection', {
      kind: 'layer',
      id: 'rect-1',
      label: 'Rectangle 1',
    })
    await waitFor(() => {
      expect(useUIStore.getState().rightSidebarVisible).toBe(true)
    })
  })

  it('migrates legacy persisted drawer mode to docked tabs sidebar', () => {
    const normalized = normalizePersistedWorkbenchLayout({
      version: 1,
      activePresetId: 'studio',
      layout: { rightDockMode: 'drawer', rightSidebarVisible: true },
    })
    expect(normalized?.layout.rightDockMode).toBe('tabs')
  })
})
