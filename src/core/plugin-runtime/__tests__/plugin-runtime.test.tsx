import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { NotebookPen, Settings, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { definePlugin } from '@/core/plugin-api'
import { ActivityRail } from '@/app/shell/ActivityRail'
import { LeftSideBar } from '@/app/shell/LeftSideBar'
import { MainWindowContent } from '@/app/shell/MainWindowContent'
import { RightSideBar } from '@/app/shell/RightSideBar'
import { useUIStore } from '@/core/store/ui-store'
import {
  PluginSlot,
  createSandboxBridgeSession,
  initializePlugins,
  pluginEventBus,
  pluginServiceRegistry,
  pluginStateChannel,
  registerPlugin,
  setPluginEnabled,
  unregisterPlugin,
  usePluginStore,
} from '../index'
import { createWorkerDefinition } from '../loaders'
import {
  executeCommand,
  getAllCommands,
  getCommandLabel,
} from '@/core/commands/registry'
import i18n from '@/core/i18n/config'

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
    pluginStateChannel.clear()
    pluginServiceRegistry.clear()
    useUIStore.setState({
      leftSidebarVisible: true,
      rightSidebarVisible: false,
      focusMode: false,
      canvasStyle: 'floating',
      activitySection: 'workspace',
    })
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

  it('registers ActivityRail buttons and switchable main/right pages with sticky state sync', async () => {
    await registerPlugin({
      id: 'notes-plugin',
      name: 'Notes',
      version: '1.0.0',
      setup(app) {
        function InspectorPage() {
          const [noteId, setNoteId] = useState(() =>
            app.state.get<string>('selectedNote')
          )
          useEffect(() => {
            return app.state.subscribe<string>('selectedNote', setNoteId)
          }, [])
          return <div>Inspector Active: {noteId ?? 'none'}</div>
        }

        const rightPage = app.ui.page('right-sidebar', {
          id: 'inspector',
          title: 'Note Inspector',
          icon: SlidersHorizontal,
          view: InspectorPage,
        })

        const mainPage = app.ui.page('main-content', {
          id: 'editor',
          title: 'Note Editor',
          view: () => <div>Main Editor View</div>,
        })

        app.ui.activity({
          id: 'notes-rail',
          label: 'Notes Rail',
          icon: NotebookPen,
          badge: 2,
          sidebarView: () => (
            <button
              type="button"
              onClick={() => {
                app.state.set('selectedNote', 'note-42')
                mainPage.activate()
                rightPage.activate()
              }}
            >
              Open Note 42
            </button>
          ),
        })
      },
    })

    render(
      <div>
        <ActivityRail />
        <LeftSideBar />
        <MainWindowContent />
        <RightSideBar />
      </div>
    )

    const railBtn = screen.getByRole('button', { name: 'Notes Rail' })
    fireEvent.click(railBtn)

    const leftActionBtn = screen.getByRole('button', { name: 'Open Note 42' })
    fireEvent.click(leftActionBtn)

    expect(useUIStore.getState().rightSidebarVisible).toBe(true)
    expect(screen.getByText('Main Editor View')).toBeInTheDocument()
    expect(screen.getByText('Inspector Active: note-42')).toBeInTheDocument()

    await unregisterPlugin('notes-plugin')
    expect(usePluginStore.getState().activityItems).toHaveLength(0)
    expect(usePluginStore.getState().pages['right-sidebar']).toHaveLength(0)
    expect(useUIStore.getState().activitySection).toBe('workspace')
  })

  it('isolates scoped app.state per plugin while supporting shared state and async services', async () => {
    const receivedLate = vi.fn()
    const receivedShared = vi.fn()

    await registerPlugin({
      id: 'provider-plugin',
      name: 'Provider',
      version: '1.0.0',
      setup(app) {
        app.state.set('token', 'secret-a')
        app.state.sharedSet('themeAccent', 'indigo')
        app.services.provide<{ value: number }, number>(
          'math:double',
          ({ value }) => value * 2
        )
      },
    })

    await registerPlugin({
      id: 'consumer-plugin',
      name: 'Consumer',
      version: '1.0.0',
      setup(app) {
        expect(app.state.get('token')).toBeUndefined()
        app.state.subscribe('token', receivedLate)
        app.state.sharedSubscribe('themeAccent', receivedShared)
        void app.services
          .call<{ value: number }, number>('math:double', { value: 21 })
          .then(res => {
            app.state.set('doubled', res)
          })
      },
    })

    expect(receivedLate).not.toHaveBeenCalled()
    expect(receivedShared).toHaveBeenCalledWith('indigo')

    await waitFor(() => {
      expect(pluginStateChannel.get('consumer-plugin:doubled')).toBe(42)
    })

    await unregisterPlugin('provider-plugin')
    await expect(
      pluginServiceRegistry.call('math:double', { value: 2 })
    ).rejects.toThrow(/not registered/)
  })

  it('bridges bidirectional events, sticky state, services, and layout RPC for sandboxes', async () => {
    const posted: unknown[] = []
    await registerPlugin({
      id: 'host-svc',
      name: 'Host Service',
      version: '1.0.0',
      setup(app) {
        app.services.provide('ping', () => 'pong')
      },
    })

    const session = createSandboxBridgeSession(
      'sandbox-ui',
      undefined,
      message => {
        posted.push(message)
      }
    )

    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '1',
      method: 'ui.openRightSidebar',
    })
    expect(useUIStore.getState().rightSidebarVisible).toBe(true)

    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '2',
      method: 'events.subscribe',
      args: ['host:notify'],
    })
    pluginEventBus.emit('host:notify', { ok: true })

    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '3',
      method: 'state.set',
      args: ['item', 'abc', 'scoped'],
    })
    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '4',
      method: 'state.subscribe',
      args: ['item', 'scoped'],
    })
    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '5',
      method: 'services.call',
      args: ['ping'],
    })
    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '6',
      method: 'commands.list',
    })
    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: '7',
      method: 'logger.log',
      args: ['info', 'sandbox hello', { source: 'test' }],
    })

    expect(posted).toContainEqual({
      __bridgeType: 'event-dispatch',
      eventName: 'host:notify',
      payload: { ok: true },
    })
    expect(posted).toContainEqual({
      __bridgeType: 'state-dispatch',
      key: 'item',
      scope: 'scoped',
      value: 'abc',
    })
    expect(posted).toContainEqual({
      __bridgeType: 'rpc-response',
      id: '5',
      result: 'pong',
    })
    expect(posted).toContainEqual({
      __bridgeType: 'rpc-response',
      id: '6',
      result: expect.any(Array),
    })
    expect(posted).toContainEqual({
      __bridgeType: 'rpc-response',
      id: '7',
      result: true,
    })

    session.dispose()
  })

  it('exposes commands.list/execute, services metadata, config, and skills APIs with permissions', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    let serviceListCount = 0
    let cmdExecuted = false

    await registerPlugin({
      id: 'provider-meta',
      name: 'Provider Meta',
      version: '1.0.0',
      setup(app) {
        app.commands.add('meta:ping', 'Meta Ping', () => {
          cmdExecuted = true
        })
        app.services.provide('meta:do', fn, {
          description: 'Do something',
          inputSchema: { type: 'object', properties: {} },
          requiresConfirmation: false,
        })
      },
    })

    await registerPlugin({
      id: 'caller-meta',
      name: 'Caller Meta',
      version: '1.0.0',
      setup: async app => {
        const services = app.services.list()
        serviceListCount = services.length
        const cmds = app.commands.list()
        expect(cmds.some(c => c.id === 'meta:ping')).toBe(true)
        const res = await app.commands.execute('meta:ping')
        expect(res.success).toBe(true)
        await app.config.set('sample', { enabled: true })
        await app.skills.list()
      },
    })

    expect(serviceListCount).toBe(1)
    expect(cmdExecuted).toBe(true)
  })

  it('isolates plugin i18n namespaces, resolves reactive labels, and cleans up on unregister', async () => {
    await i18n.changeLanguage('en')
    const langSpy = vi.fn()

    await registerPlugin({
      id: 'i18n-demo',
      name: 'I18n Demo',
      version: '1.0.0',
      setup(app) {
        app.i18n.addResources({
          en: {
            activity: 'Demo Tool',
            cmdLabel: 'Run Demo',
          },
          zh: {
            activity: '示例工具',
            cmdLabel: '运行示例',
          },
        })
        app.i18n.onLanguageChange(langSpy)
        app.ui.activity({
          id: 'demo-act',
          label: 'Demo Tool',
          labelKey: 'activity',
          mainView: () => <div>{app.i18n.t('activity')}</div>,
        })
        app.commands.add('i18n-demo:run', 'Run Demo', vi.fn(), {
          labelKey: 'cmdLabel',
        })
      },
    })

    expect(i18n.hasResourceBundle('en', 'i18n-demo')).toBe(true)
    const cmd = getAllCommands({
      openPreferences: vi.fn(),
      showToast: vi.fn(),
    }).find(c => c.id === 'i18n-demo:run')
    expect(cmd).toBeDefined()
    if (cmd) {
      expect(getCommandLabel(cmd, i18n.t.bind(i18n))).toBe('Run Demo')
    }

    await i18n.changeLanguage('zh')
    expect(langSpy).toHaveBeenCalledWith('zh')
    if (cmd) {
      expect(getCommandLabel(cmd, i18n.t.bind(i18n))).toBe('运行示例')
    }

    await unregisterPlugin('i18n-demo')
    expect(i18n.hasResourceBundle('en', 'i18n-demo')).toBe(false)
    expect(i18n.hasResourceBundle('zh', 'i18n-demo')).toBe(false)
    await i18n.changeLanguage('en')
  })

  it('clears scoped state entries on unregister and supports state.unsubscribe in sandbox bridge', async () => {
    await registerPlugin({
      id: 'state-cleanup-plugin',
      name: 'State Cleanup',
      version: '1.0.0',
      setup(app) {
        app.state.set('count', 1)
      },
    })

    expect(pluginStateChannel.get('state-cleanup-plugin:count')).toBe(1)

    const sent: unknown[] = []
    const session = createSandboxBridgeSession(
      'state-cleanup-plugin',
      ['events:listen'],
      msg => sent.push(msg)
    )

    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: 'sub-1',
      method: 'state.subscribe',
      args: ['count', 'scoped'],
    })
    pluginStateChannel.set('state-cleanup-plugin:count', 2)

    await session.handleMessage({
      __bridgeType: 'rpc-request',
      id: 'unsub-1',
      method: 'state.unsubscribe',
      args: ['count', 'scoped'],
    })
    const countAfterUnsub = sent.length
    pluginStateChannel.set('state-cleanup-plugin:count', 3)
    expect(sent.length).toBe(countAfterUnsub)

    session.dispose()
    await unregisterPlugin('state-cleanup-plugin')
    expect(pluginStateChannel.get('state-cleanup-plugin:count')).toBeUndefined()
  })

  it('revokes Blob URL if Worker constructor throws during worker plugin setup', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('console.log("worker")', { status: 200 }))
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:test-worker-url')
    const revokeUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined)
    const workerSpy = vi.fn(function MockWorker() {
      throw new Error('Worker unsupported')
    })
    vi.stubGlobal('Worker', workerSpy)

    try {
      const def = await createWorkerDefinition({
        manifest: {
          id: 'worker-fail',
          name: 'Worker Fail',
          version: '1.0.0',
          entry: 'index.worker.js',
        },
        runtime: 'worker',
        status: 'activating',
        readonly: false,
        crashCount: 0,
        source: 'external',
        entry: 'index.worker.js',
      })

      expect(() =>
        def.setup?.({} as Parameters<NonNullable<typeof def.setup>>[0])
      ).toThrow('Worker unsupported')
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:test-worker-url')
    } finally {
      vi.unstubAllGlobals()
      fetchSpy.mockRestore()
      createUrlSpy.mockRestore()
      revokeUrlSpy.mockRestore()
    }
  })

  it('registers floating windows via app.ui.window and closes them on unregister', async () => {
    useUIStore.setState({ floatingWindows: [], floatingWindowRects: {} })
    let handleKey = ''

    await registerPlugin({
      id: 'float-plugin',
      name: 'Float Plugin',
      version: '1.0.0',
      setup(app) {
        const win = app.ui.window({
          id: 'tool',
          title: 'Floating Tool',
          view: FirstWidget,
        })
        handleKey = win.key
        win.open()
        expect(win.isOpen()).toBe(true)
        expect(app.ui.layout.listWindows()).toEqual([
          {
            key: win.key,
            pluginId: 'float-plugin',
            title: 'Floating Tool',
            open: true,
          },
        ])
      },
    })

    expect(usePluginStore.getState().windows).toHaveLength(1)
    expect(
      useUIStore.getState().floatingWindows.some(w => w.key === handleKey)
    ).toBe(true)

    await unregisterPlugin('float-plugin')
    expect(usePluginStore.getState().windows).toHaveLength(0)
    expect(useUIStore.getState().floatingWindows).toHaveLength(0)
  })
})
