import { useEffect } from 'react'
import { tinykeys, type KeybindingsMap } from 'tinykeys'
import { usePluginStore } from '@/core/plugin-runtime'
import { useCommandContext } from './use-command-context'
import { useKeyboardShortcuts } from './use-keyboard-shortcuts'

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
 * Main window event listeners - handles global keyboard shortcuts and plugin shortcuts via tinykeys.
 */
export function useMainWindowEventListeners() {
  const commandContext = useCommandContext()
  const shortcuts = usePluginStore(state => state.shortcuts)

  useKeyboardShortcuts(commandContext)

  useEffect(() => {
    if (shortcuts.length === 0) return

    const bindings: KeybindingsMap = {}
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
