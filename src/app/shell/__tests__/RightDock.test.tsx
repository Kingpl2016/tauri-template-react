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
import { BUILTIN_INSPECTOR_PAGE_KEY, useUIStore } from '@/core/store/ui-store'
import { RightSideBar } from '../RightSideBar'
import { RightDockRail } from '../RightDockRail'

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

describe('RightDock reusable multi-panel container', () => {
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
      rightDockRailVisible: true,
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
      },
    })

    const paneAId = useUIStore.getState().openRightPane('draft-plugin:draft')
    const paneBId = useUIStore
      .getState()
      .openRightPane(BUILTIN_INSPECTOR_PAGE_KEY)
    useUIStore.getState().setRightDockActiveInstance(paneAId)

    render(<RightSideBar />)

    const input = screen.getByLabelText(`draft-${paneAId}`)
    fireEvent.change(input, { target: { value: 'unsaved prompt' } })
    expect(input).toHaveValue('unsaved prompt')

    // Switch to Inspector tab, then back to Drafts tab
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

  it('supports Ctrl+Click on RightDockRail to append a pane into split mode and auto-focuses on workspace:selection', async () => {
    await registerPlugin({
      id: 'cad-inspector',
      name: 'CAD Inspector',
      version: '1.0.0',
      setup(app) {
        app.ui.page('right-sidebar', {
          id: 'layer-props',
          title: 'Layer Props',
          icon: Layers,
          whenSelection: ['layer'],
          autoFocusOnSelection: true,
          view: SelectionInspectorPane,
        })
      },
    })

    useUIStore.getState().openRightPane(BUILTIN_INSPECTOR_PAGE_KEY)

    render(
      <div>
        <RightSideBar />
        <RightDockRail />
      </div>
    )

    // Ctrl+Click Layer Props icon on right dock rail -> splits into 2 panes
    const railBtn = screen.getByRole('button', { name: 'Layer Props' })
    fireEvent.click(railBtn, { ctrlKey: true })

    await waitFor(() => {
      expect(useUIStore.getState().rightDockMode).toBe('split')
      expect(useUIStore.getState().rightDockPanes).toHaveLength(2)
    })
    expect(screen.getByTestId('selection-inspector')).toBeInTheDocument()

    // Collapse right sidebar and emit workspace:selection -> auto-opens matching inspector
    useUIStore.getState().setRightSidebarVisible(false)
    pluginStateChannel.set('shared:workspace:selection', {
      kind: 'layer',
      id: 'rect-1',
      label: 'Rectangle 1',
    })

    await waitFor(() => {
      expect(useUIStore.getState().rightSidebarVisible).toBe(true)
    })
  })
})
