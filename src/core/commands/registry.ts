import type { TFunction } from 'i18next'
import { resolvePluginText } from '@/core/i18n'
import type { AppCommand, CommandContext } from './types'

const commandRegistry = new Map<string, AppCommand>()
const listeners = new Set<() => void>()
let registryVersion = 0

type LazyCommandActivator = (commandId: string) => Promise<void>
let lazyActivator: LazyCommandActivator | null = null

function notifyChange(): void {
  registryVersion += 1
  for (const listener of listeners) {
    listener()
  }
}

export function setLazyCommandActivator(
  activator: LazyCommandActivator | null
): void {
  lazyActivator = activator
}

export function subscribeCommands(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getCommandsSnapshot(): number {
  return registryVersion
}

export function registerCommands(commands: AppCommand[]): void {
  commands.forEach(cmd => commandRegistry.set(cmd.id, cmd))
  notifyChange()
}

export function unregisterCommands(commandIds: string[]): void {
  let changed = false
  commandIds.forEach(id => {
    if (commandRegistry.delete(id)) {
      changed = true
    }
  })
  if (changed) {
    notifyChange()
  }
}

export function getCommandLabel(cmd: AppCommand, t?: TFunction): string {
  if (cmd.labelKey && t) {
    const translated = resolvePluginText(t, cmd.pluginId, cmd.labelKey, '')
    if (translated) return translated
  }
  return cmd.label ?? cmd.labelKey
}

export function getCommandDescription(cmd: AppCommand, t?: TFunction): string {
  if (cmd.descriptionKey && t) {
    const translated = resolvePluginText(
      t,
      cmd.pluginId,
      cmd.descriptionKey,
      ''
    )
    if (translated) return translated
  }
  if (cmd.description) return cmd.description
  if (!cmd.descriptionKey) return ''
  return t ? t(cmd.descriptionKey) : cmd.descriptionKey
}

export function getAllCommands(
  context: CommandContext,
  searchValue = '',
  t?: TFunction
): AppCommand[] {
  const allCommands = Array.from(commandRegistry.values()).filter(
    command => !command.isAvailable || command.isAvailable(context)
  )

  if (searchValue.trim() && t) {
    const search = searchValue.toLowerCase()
    return allCommands.filter(cmd => {
      const label = getCommandLabel(cmd, t).toLowerCase()
      const description = getCommandDescription(cmd, t).toLowerCase()
      const hasKeyword = cmd.keywords?.some(k =>
        k.toLowerCase().includes(search)
      )
      return (
        label.includes(search) || description.includes(search) || hasKeyword
      )
    })
  }

  return allCommands
}

export async function executeCommand(
  commandId: string,
  context: CommandContext
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!commandRegistry.has(commandId) && lazyActivator) {
      await lazyActivator(commandId)
    }

    const command = commandRegistry.get(commandId)

    if (!command) {
      return {
        success: false,
        error: `Command '${commandId}' not found`,
      }
    }

    if (command.isAvailable && !command.isAvailable(context)) {
      return {
        success: false,
        error: `Command '${commandId}' is not available`,
      }
    }

    await command.execute(context)

    return { success: true }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error'

    return {
      success: false,
      error: `Failed to execute command '${commandId}': ${errorMessage}`,
    }
  }
}
