import { beforeEach, describe, expect, it } from 'vitest'
import { useUIStore } from '../../ui-store'
import { FLOATING_WINDOW_RECTS_STORAGE_KEY } from '../slices/window-slice'

const RECT_A = { x: 100, y: 80, width: 500, height: 420 }
const RECT_B = { x: 240, y: 120, width: 460, height: 500 }

describe('UIStore window-slice', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useUIStore.setState({
      floatingWindows: [],
      floatingWindowRects: {},
    })
  })

  it('opens multiple windows, promotes z-order on focus, and closes cleanly', () => {
    const store = useUIStore.getState()
    store.openFloatingWindow('win:a', RECT_A)
    store.openFloatingWindow('win:b', RECT_B)

    let list = useUIStore.getState().floatingWindows
    expect(list).toHaveLength(2)
    expect(list.find(w => w.key === 'win:b')?.z).toBeGreaterThan(
      list.find(w => w.key === 'win:a')?.z ?? 0
    )

    useUIStore.getState().focusFloatingWindow('win:a')
    list = useUIStore.getState().floatingWindows
    expect(list.find(w => w.key === 'win:a')?.z).toBeGreaterThan(
      list.find(w => w.key === 'win:b')?.z ?? 0
    )

    useUIStore.getState().closeFloatingWindow('win:a')
    expect(useUIStore.getState().floatingWindows.map(w => w.key)).toEqual([
      'win:b',
    ])
  })

  it('persists committed rect to localStorage and toggles maximized state', () => {
    useUIStore.getState().openFloatingWindow('win:a', RECT_A)
    useUIStore.getState().toggleFloatingWindowMaximized('win:a')
    expect(useUIStore.getState().floatingWindows[0]?.maximized).toBe(true)

    const moved = { x: 160, y: 96, width: 640, height: 480 }
    useUIStore.getState().setFloatingWindowRect('win:a', moved)

    const current = useUIStore.getState().floatingWindows[0]
    expect(current?.rect).toEqual(moved)
    expect(current?.maximized).toBe(false)

    const raw = window.localStorage.getItem(FLOATING_WINDOW_RECTS_STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw ?? '{}')).toEqual({ 'win:a': moved })
  })
})
