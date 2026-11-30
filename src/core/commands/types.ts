import type { LucideIcon } from 'lucide-react'

export interface AppCommand {
  id: string
  /** Optional owning plugin ID used to resolve plugin-namespaced i18n keys */
  pluginId?: string
  /** Translation key for the command label (e.g., 'commands.showLeftSidebar.label') */
  labelKey: string
  /** Optional plain-text label (used by external plugins without i18n keys) */
  label?: string
  /** Translation key for the command description (e.g., 'commands.showLeftSidebar.description') */
  descriptionKey?: string
  /** Optional plain-text description */
  description?: string
  icon?: LucideIcon
  group?: string
  /** Optional translation key for the command group */
  groupKey?: string
  keywords?: string[]
  execute: (context: CommandContext) => void | Promise<void>
  isAvailable?: (context: CommandContext) => boolean
  shortcut?: string
}

export interface CommandGroup {
  id: string
  label: string
  commands: AppCommand[]
}

export interface CommandContext {
  // Preferences
  openPreferences: () => void

  // Notifications
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
}
