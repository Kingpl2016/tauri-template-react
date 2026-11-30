import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { useUIStore } from '@/core/store/ui-store'
import { useCommandContext } from '@/core/hooks/use-command-context'
import {
  getAllCommands,
  executeCommand,
  subscribeCommands,
  getCommandsSnapshot,
  getCommandLabel,
  getCommandDescription,
} from '@/core/commands'
import { Kbd } from '@/components/ui/kbd'
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from '@/components/ui/command'

export function CommandPalette() {
  const { t } = useTranslation()
  const commandPaletteOpen = useUIStore(state => state.commandPaletteOpen)
  const setCommandPaletteOpen = useUIStore(state => state.setCommandPaletteOpen)
  const toggleCommandPalette = useUIStore(state => state.toggleCommandPalette)
  const commandContext = useCommandContext()
  const [search, setSearch] = useState('')
  // Subscribe to dynamic plugin command registrations
  useSyncExternalStore(subscribeCommands, getCommandsSnapshot)

  // Get all available commands grouped by category
  const commands = getAllCommands(commandContext, search, t)
  const commandGroups = commands.reduce(
    (groups, command) => {
      const group = command.groupKey
        ? resolvePluginText(
            t,
            command.pluginId,
            command.groupKey,
            command.group || 'other'
          )
        : command.group || 'other'
      if (!groups[group]) {
        groups[group] = []
      }
      groups[group].push(command)
      return groups
    },
    {} as Record<string, typeof commands>
  )

  // Handle command execution
  const handleCommandSelect = async (commandId: string) => {
    setCommandPaletteOpen(false)
    setSearch('') // Clear search when closing

    const result = await executeCommand(commandId, commandContext)

    if (!result.success && result.error) {
      commandContext.showToast(result.error, 'error')
    }
  }

  // Handle dialog open/close with search clearing
  const handleOpenChange = (open: boolean) => {
    setCommandPaletteOpen(open)
    if (!open) {
      setSearch('') // Clear search when closing
    }
  }

  // Keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        toggleCommandPalette()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [toggleCommandPalette])

  // Helper function to get readable group labels
  const getGroupLabel = (groupName: string): string => {
    const key = `commands.group.${groupName}`
    const translated = t(key)
    // If translation exists, use it; otherwise capitalize the group name
    return translated !== key
      ? translated
      : groupName.charAt(0).toUpperCase() + groupName.slice(1)
  }

  return (
    <CommandDialog
      open={commandPaletteOpen}
      onOpenChange={handleOpenChange}
      title={t('commandPalette.title')}
      description={t('commandPalette.placeholder')}
      className="max-w-xl rounded-xl border-border/80 bg-popover/95 shadow-2xl backdrop-blur-xl"
    >
      <CommandInput
        placeholder={t('commandPalette.placeholder')}
        value={search}
        onValueChange={setSearch}
      />
      <CommandList className="max-h-[340px] p-1">
        <CommandEmpty>{t('commandPalette.noResults')}</CommandEmpty>

        {Object.entries(commandGroups).map(([groupName, groupCommands]) => (
          <CommandGroup key={groupName} heading={getGroupLabel(groupName)}>
            {groupCommands.map(command => (
              <CommandItem
                key={command.id}
                value={command.id}
                onSelect={() => handleCommandSelect(command.id)}
                className="rounded-lg py-2"
              >
                {command.icon && (
                  <command.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                )}
                <span className="font-medium">
                  {getCommandLabel(command, t)}
                </span>
                {(command.description || command.descriptionKey) && (
                  <span className="ml-auto truncate pl-3 text-xs text-muted-foreground">
                    {getCommandDescription(command, t)}
                  </span>
                )}
                {command.shortcut && (
                  <CommandShortcut>
                    <Kbd className="h-5 px-1.5 text-[11px]">
                      {command.shortcut}
                    </Kbd>
                  </CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
      <div className="flex items-center justify-between border-t border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
        <span>{t('commandPalette.footerHint')}</span>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1">
            <Kbd className="h-4 min-w-4 px-1 text-[10px]">↵</Kbd>
            {t('commandPalette.executeHint')}
          </span>
          <span className="flex items-center gap-1">
            <Kbd className="h-4 min-w-4 px-1 text-[10px]">Esc</Kbd>
            {t('commandPalette.closeHint')}
          </span>
        </div>
      </div>
    </CommandDialog>
  )
}
