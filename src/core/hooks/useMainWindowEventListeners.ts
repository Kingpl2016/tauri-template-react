import { useEffect } from 'react'
import { tinykeys, type KeybindingsMap } from 'tinykeys'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { useCommandContext } from './use-command-context'

function toTinykeysBinding(combo: string): string {
  return combo
    .split('+')
    .map(part => {
      const token = part.trim().toLowerCase()
      if (token === 'mod') return '$mod'
      if (token === 'shift') return 'Shift'
      if (token === 'alt') return 'Alt'
      if (token === 'ctrl' || token === 'control') return 'Control'
      if (token === 'meta' || token === 'cmd') return 'Meta'
      return token
    })
    .join('+')
}

/**
 * Main window event listeners - handles global app & plugin shortcuts in a single tinykeys binding.
 */
export function useMainWindowEventListeners() {
  const commandContext = useCommandContext()
  const shortcuts = usePluginStore(state => state.shortcuts)

  useEffect(() => {
    const bindings: KeybindingsMap = {
      '$mod+k': event => {
        event.preventDefault()
        useUIStore.getState().toggleCommandPalette()
      },
      '$mod+,': event => {
        event.preventDefault()
        commandContext.openPreferences()
      },
      '$mod+1': event => {
        event.preventDefault()
        useUIStore.getState().toggleLeftSidebar()
      },
      '$mod+b': event => {
        event.preventDefault()
        useUIStore.getState().toggleLeftSidebar()
      },
      '$mod+2': event => {
        event.preventDefault()
        useUIStore.getState().toggleRightSidebar()
      },
      '$mod+j': event => {
        event.preventDefault()
        useUIStore.getState().toggleBottomPanel()
      },
      '$mod+Backslash': event => {
        event.preventDefault()
        useUIStore.getState().toggleFocusMode()
      },
    }

    for (const shortcut of shortcuts) {
      const binding = toTinykeysBinding(shortcut.combo)
      if (bindings[binding]) continue

      bindings[binding] = event => {
        if (shortcut.when && !shortcut.when(commandContext)) {
          return
        }
        event.preventDefault()
        shortcut.handler(commandContext)
      }
    }

    return tinykeys(window, bindings)
  }, [shortcuts, commandContext])
}
