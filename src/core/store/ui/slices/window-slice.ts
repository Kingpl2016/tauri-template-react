import type { UISliceCreator, UIWindowSlice } from '../types'
import { isValidWindowRect, type FloatingWindowRect } from '../window-geometry'

export const FLOATING_WINDOW_RECTS_STORAGE_KEY = 'app.floating-windows.v1'

function readStoredRects(): Record<string, FloatingWindowRect> {
  try {
    const raw = window.localStorage.getItem(FLOATING_WINDOW_RECTS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(([, rect]) =>
        isValidWindowRect(rect)
      )
    ) as Record<string, FloatingWindowRect>
  } catch {
    return {}
  }
}

function writeStoredRects(rects: Record<string, FloatingWindowRect>): void {
  try {
    window.localStorage.setItem(
      FLOATING_WINDOW_RECTS_STORAGE_KEY,
      JSON.stringify(rects)
    )
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const createWindowSlice: UISliceCreator<UIWindowSlice> = (set, get) => ({
  floatingWindows: [],
  floatingWindowRects: readStoredRects(),

  openFloatingWindow: (key, rect) => {
    set(
      state => {
        const topZ = state.floatingWindows.reduce(
          (max, item) => Math.max(max, item.z),
          0
        )
        const existing = state.floatingWindows.find(item => item.key === key)
        if (existing) {
          return {
            floatingWindows: state.floatingWindows.map(item =>
              item.key === key ? { ...item, z: topZ + 1 } : item
            ),
          }
        }
        return {
          floatingWindows: [
            ...state.floatingWindows,
            { key, rect, z: topZ + 1, maximized: false },
          ],
        }
      },
      undefined,
      'openFloatingWindow'
    )
  },

  closeFloatingWindow: key => {
    if (!get().floatingWindows.some(item => item.key === key)) return
    set(
      state => ({
        floatingWindows: state.floatingWindows.filter(item => item.key !== key),
      }),
      undefined,
      'closeFloatingWindow'
    )
  },

  focusFloatingWindow: key => {
    const { floatingWindows } = get()
    const target = floatingWindows.find(item => item.key === key)
    if (!target) return
    const topZ = floatingWindows.reduce((max, item) => Math.max(max, item.z), 0)
    if (target.z === topZ) return
    set(
      {
        floatingWindows: floatingWindows.map(item =>
          item.key === key ? { ...item, z: topZ + 1 } : item
        ),
      },
      undefined,
      'focusFloatingWindow'
    )
  },

  setFloatingWindowRect: (key, rect) => {
    const nextRects = { ...get().floatingWindowRects, [key]: rect }
    set(
      state => ({
        floatingWindowRects: nextRects,
        floatingWindows: state.floatingWindows.map(item =>
          item.key === key ? { ...item, rect, maximized: false } : item
        ),
      }),
      undefined,
      'setFloatingWindowRect'
    )
    writeStoredRects(nextRects)
  },

  toggleFloatingWindowMaximized: key => {
    set(
      state => ({
        floatingWindows: state.floatingWindows.map(item =>
          item.key === key ? { ...item, maximized: !item.maximized } : item
        ),
      }),
      undefined,
      'toggleFloatingWindowMaximized'
    )
  },
})
