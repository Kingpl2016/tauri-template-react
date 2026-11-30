import { useEffect } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useUIStore } from '@/core/store/ui-store'
import { usePlatform } from './use-platform'

/**
 * Manages square corners based on platform and fullscreen state.
 *
 * Rules:
 * - macOS: always rounded (OS handles window corners)
 * - Windows: square when fullscreen (no rounded corners needed at screen edge)
 * - Linux: square when fullscreen
 */
export function useSquareCornersEffect() {
  const platform = usePlatform()
  const setSquareCorners = useUIStore(state => state.setSquareCorners)

  useEffect(() => {
    // macOS always has rounded corners via windowEffects
    if (platform === 'macos') {
      setSquareCorners(false)
      return
    }

    let cancelled = false
    let rafId: number | null = null
    let unlistenFn: (() => void) | null = null
    const appWindow = getCurrentWindow()

    const updateCorners = async () => {
      try {
        const isFullscreen = await appWindow.isFullscreen()
        if (!cancelled) {
          // Windows/Linux: square corners only in fullscreen
          setSquareCorners(isFullscreen)
        }
      } catch {
        // Ignore when running outside Tauri window context
      }
    }

    // Check initial state
    void updateCorners()

    // Listen for window state changes (coalesced per animation frame)
    void appWindow
      .onResized(() => {
        if (cancelled || rafId !== null) return
        rafId = window.requestAnimationFrame(() => {
          rafId = null
          if (!cancelled) void updateCorners()
        })
      })
      .then(fn => {
        if (cancelled) {
          fn()
        } else {
          unlistenFn = fn
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      unlistenFn?.()
    }
  }, [platform, setSquareCorners])
}
