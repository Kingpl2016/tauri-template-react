import { useEffect } from 'react'
import { tinykeys } from 'tinykeys'
import { useUIStore } from '@/core/store/ui-store'
import type { CommandContext } from '@/core/commands/types'

/**
 * Handles global keyboard shortcuts for the application:
 * - Cmd/Ctrl+, : Open preferences
 * - Cmd/Ctrl+1 : Toggle left sidebar
 * - Cmd/Ctrl+2 : Toggle right sidebar
 * - Cmd/Ctrl+\ : Toggle focus mode
 */
export function useKeyboardShortcuts(commandContext: CommandContext) {
  useEffect(() => {
    return tinykeys(window, {
      '$mod+,': event => {
        event.preventDefault()
        commandContext.openPreferences()
      },
      '$mod+1': event => {
        event.preventDefault()
        useUIStore.getState().toggleLeftSidebar()
      },
      '$mod+2': event => {
        event.preventDefault()
        useUIStore.getState().toggleRightSidebar()
      },
      '$mod+Backslash': event => {
        event.preventDefault()
        useUIStore.getState().toggleFocusMode()
      },
    })
  }, [commandContext])
}
