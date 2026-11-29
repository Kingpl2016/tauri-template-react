import { useEffect, useRef } from 'react'
import { useTheme } from '@/core/hooks/use-theme'
import type { Disposer, PluginMountFn } from '@/core/plugin-api'

interface NativeMountHostProps {
  mountFn: PluginMountFn
}

function resolveCurrentTheme(theme: string): 'light' | 'dark' {
  if (theme === 'dark') return 'dark'
  if (theme === 'light') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/**
 * Hosts a framework-agnostic DOM mount function inside a React slot.
 * Enables zero-build external JS plugins to render UI without bundling React.
 */
export function NativeMountHost({ mountFn }: NativeMountHostProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const { theme } = useTheme()
  const resolvedTheme = resolveCurrentTheme(theme)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let cleanup: Disposer | undefined
    try {
      const maybeCleanup = mountFn({ container, theme: resolvedTheme })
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
  }, [mountFn, resolvedTheme])

  return <div ref={containerRef} className="h-full w-full" />
}
