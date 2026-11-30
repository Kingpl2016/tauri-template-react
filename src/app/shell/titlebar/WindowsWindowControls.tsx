import { useState, useEffect } from 'react'
import { cn } from '@/shared/lib/utils'
import { useCommandContext } from '@/core/hooks/use-command-context'
import { executeCommand } from '@/core/commands'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { WindowsIcons } from './WindowControlIcons'

/**
 * Windows-style window control buttons (minimize, maximize/restore, close).
 * Positioned on the RIGHT side of the title bar, following Windows conventions.
 */
export function WindowsWindowControls() {
  const context = useCommandContext()
  const [isMaximized, setIsMaximized] = useState(false)

  // Initialize and sync maximized state with actual window state
  useEffect(() => {
    const appWindow = getCurrentWindow()

    // Query initial state
    appWindow
      .isMaximized()
      .then(setIsMaximized)
      .catch(() => {
        // Ignore errors - window may not be ready
      })

    // Subscribe to resize events to keep state in sync (coalesced per animation frame)
    let aborted = false
    let rafId: number | null = null
    let resolvedUnsub: (() => void) | null = null

    appWindow
      .onResized(() => {
        if (aborted || rafId !== null) return
        rafId = window.requestAnimationFrame(() => {
          rafId = null
          if (aborted) return
          void appWindow
            .isMaximized()
            .then(maximized => {
              if (!aborted) setIsMaximized(maximized)
            })
            .catch(() => undefined)
        })
      })
      .then(unsub => {
        if (aborted) {
          unsub()
        } else {
          resolvedUnsub = unsub
        }
      })
      .catch(() => undefined)

    return () => {
      aborted = true
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      if (resolvedUnsub) {
        resolvedUnsub()
      }
    }
  }, [])

  const handleClose = async () => {
    await executeCommand('window-close', context)
  }

  const handleMinimize = async () => {
    await executeCommand('window-minimize', context)
  }

  const handleMaximizeToggle = async () => {
    try {
      const appWindow = getCurrentWindow()
      const maximized = await appWindow.isMaximized()
      if (maximized) {
        await appWindow.unmaximize()
        setIsMaximized(false)
      } else {
        await appWindow.maximize()
        setIsMaximized(true)
      }
    } catch {
      await executeCommand('window-toggle-maximize', context)
    }
  }

  // Base button styles for Windows controls
  const buttonClass =
    'flex h-10 w-11 items-center justify-center transition-colors'

  return (
    <div className="flex">
      {/* Minimize */}
      <button
        type="button"
        onClick={handleMinimize}
        className={cn(buttonClass, 'hover:bg-foreground/10')}
        title="Minimize"
        aria-label="Minimize window"
      >
        <WindowsIcons.minimize />
      </button>

      {/* Maximize/Restore */}
      <button
        type="button"
        onClick={handleMaximizeToggle}
        className={cn(buttonClass, 'hover:bg-foreground/10')}
        title={isMaximized ? 'Restore' : 'Maximize'}
        aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
      >
        {isMaximized ? <WindowsIcons.restore /> : <WindowsIcons.maximize />}
      </button>

      {/* Close */}
      <button
        type="button"
        onClick={handleClose}
        className={cn(
          buttonClass,
          'hover:bg-destructive hover:text-destructive-foreground'
        )}
        title="Close"
        aria-label="Close window"
      >
        <WindowsIcons.close />
      </button>
    </div>
  )
}
