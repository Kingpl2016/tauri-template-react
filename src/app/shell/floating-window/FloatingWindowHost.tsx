import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import {
  closePluginWindow,
  PluginBoundary,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import {
  clampWindowRect,
  getMaximizedWindowRect,
  getWindowViewport,
} from '@/core/store/ui/window-geometry'
import { FloatingWindowFrame } from './FloatingWindowFrame'

/**
 * Renders all open non-modal plugin windows registered via `app.ui.window()`.
 */
export function FloatingWindowHost() {
  const openWindows = useUIStore(state => state.floatingWindows)

  useEffect(() => {
    if (openWindows.length === 0) return
    const handleResize = () => {
      const viewport = getWindowViewport()
      const contributions = new Map(
        usePluginStore.getState().windows.map(item => [item.key, item])
      )
      const ui = useUIStore.getState()
      for (const win of ui.floatingWindows) {
        if (win.maximized) continue
        const spec = contributions.get(win.key)
        const minSize = spec?.minSize ?? { width: 320, height: 240 }
        const clamped = clampWindowRect(win.rect, minSize, viewport)
        if (
          clamped.x !== win.rect.x ||
          clamped.y !== win.rect.y ||
          clamped.width !== win.rect.width ||
          clamped.height !== win.rect.height
        ) {
          ui.setFloatingWindowRect(win.key, clamped)
        }
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [openWindows.length])

  if (openWindows.length === 0) {
    return null
  }

  return <FloatingWindowHostInner />
}

function FloatingWindowHostInner() {
  const { t } = useTranslation()
  const openWindows = useUIStore(state => state.floatingWindows)
  const contributions = usePluginStore(state => state.windows)
  const contributionByKey = new Map(contributions.map(item => [item.key, item]))
  const topZ = openWindows.reduce((max, item) => Math.max(max, item.z), 0)
  const viewport = getWindowViewport()

  return (
    <>
      {openWindows.map(win => {
        const spec = contributionByKey.get(win.key)
        if (!spec) return null
        const Component = spec.component
        const title = resolvePluginText(
          t,
          spec.pluginId,
          spec.titleKey,
          spec.title
        )
        const effectiveRect = win.maximized
          ? getMaximizedWindowRect(viewport)
          : win.rect

        return (
          <FloatingWindowFrame
            key={win.key}
            windowKey={win.key}
            title={title}
            icon={spec.icon}
            rect={effectiveRect}
            zIndex={40 + win.z}
            maximized={win.maximized}
            active={win.z === topZ}
            minSize={spec.minSize}
            onFocus={() => useUIStore.getState().focusFloatingWindow(win.key)}
            onClose={() => closePluginWindow(win.key)}
            onToggleMaximize={() =>
              useUIStore.getState().toggleFloatingWindowMaximized(win.key)
            }
            onCommitRect={rect =>
              useUIStore.getState().setFloatingWindowRect(win.key, rect)
            }
          >
            <PluginBoundary pluginId={spec.pluginId}>
              <Suspense fallback={null}>
                <Component />
              </Suspense>
            </PluginBoundary>
          </FloatingWindowFrame>
        )
      })}
    </>
  )
}
