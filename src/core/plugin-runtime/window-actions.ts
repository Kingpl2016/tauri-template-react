import { useUIStore } from '@/core/store/ui-store'
import {
  clampWindowRect,
  computeInitialWindowRect,
  getWindowViewport,
} from '@/core/store/ui/window-geometry'
import { usePluginStore } from './plugin-store'

/** Open (or bring to front) a floating window registered via `app.ui.window()` */
export function openPluginWindow(key: string): void {
  const contribution = usePluginStore
    .getState()
    .windows.find(item => item.key === key)
  if (!contribution) return
  const ui = useUIStore.getState()
  const viewport = getWindowViewport()
  const remembered = ui.floatingWindowRects[key]
  const rect = remembered
    ? clampWindowRect(remembered, contribution.minSize, viewport)
    : computeInitialWindowRect(
        contribution.defaultSize,
        contribution.minSize,
        contribution.placement,
        viewport,
        ui.floatingWindows.length
      )
  ui.openFloatingWindow(key, rect)
}

export function closePluginWindow(key: string): void {
  useUIStore.getState().closeFloatingWindow(key)
}

export function isPluginWindowOpen(key: string): boolean {
  return useUIStore.getState().floatingWindows.some(item => item.key === key)
}

export function togglePluginWindow(key: string): void {
  if (isPluginWindowOpen(key)) {
    closePluginWindow(key)
  } else {
    openPluginWindow(key)
  }
}
