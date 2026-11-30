import { useEffect, useRef } from 'react'
import { useResolvedTheme } from '@/core/hooks/use-theme'
import type { Disposer, PluginMountFn } from '@/core/plugin-api'

interface NativeMountHostProps {
  mountFn: PluginMountFn
}

/**
 * Hosts a framework-agnostic DOM mount function inside a React slot.
 * Enables zero-build external JS plugins to render UI without bundling React.
 */
export function NativeMountHost({ mountFn }: NativeMountHostProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const resolvedTheme = useResolvedTheme()
  const latestThemeRef = useRef(resolvedTheme)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    container.dataset.theme = latestThemeRef.current
    let cleanup: Disposer | undefined
    try {
      const maybeCleanup = mountFn({
        container,
        theme: latestThemeRef.current,
      })
      if (typeof maybeCleanup === 'function') {
        cleanup = maybeCleanup
      }
    } catch (error) {
      container.textContent =
        error instanceof Error ? error.message : 'Failed to mount plugin view'
    }

    return () => {
      if (typeof cleanup === 'function') {
        try {
          cleanup()
        } catch {
          // Ignore cleanup errors on unmount
        }
      }
      container.replaceChildren()
    }
  }, [mountFn])

  useEffect(() => {
    latestThemeRef.current = resolvedTheme
    const container = containerRef.current
    if (!container) return
    container.dataset.theme = resolvedTheme
    container.dispatchEvent(
      new CustomEvent('app:theme-change', { detail: { theme: resolvedTheme } })
    )
  }, [resolvedTheme])

  return <div ref={containerRef} className="h-full w-full" />
}
