import { useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { resolvePluginText } from '@/core/i18n'
import {
  getAllCommands,
  getCommandDescription,
  getCommandLabel,
  getCommandsSnapshot,
  subscribeCommands,
  useCommandContext,
} from '@/core/commands'

export function ShortcutsPopover() {
  const { t } = useTranslation()
  const commandContext = useCommandContext()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  useSyncExternalStore(subscribeCommands, getCommandsSnapshot)

  const commandsWithShortcuts = getAllCommands(commandContext, '', t).filter(
    cmd => Boolean(cmd.shortcut)
  )

  const normalized = filter.trim().toLowerCase()
  const filtered = commandsWithShortcuts.filter(cmd => {
    if (!normalized) return true
    const label = getCommandLabel(cmd, t).toLowerCase()
    const desc = getCommandDescription(cmd, t).toLowerCase()
    const shortcut = (cmd.shortcut ?? '').toLowerCase()
    return (
      label.includes(normalized) ||
      desc.includes(normalized) ||
      shortcut.includes(normalized)
    )
  })

  return (
    <Popover
      open={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen)
        if (!nextOpen) setFilter('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-foreground/70 hover:text-foreground"
          title={t('rail.shortcuts')}
          aria-label={t('rail.shortcuts')}
        >
          <Keyboard className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 space-y-2.5 rounded-xl border-border/80 bg-popover/95 p-3 shadow-xl backdrop-blur-xl"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">
            {t('preferences.shortcuts.title')}
          </span>
          <span className="tabular-nums text-[10px] text-muted-foreground">
            {filtered.length}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder={t('preferences.shortcuts.searchPlaceholder')}
            className="h-7 bg-background/70 pl-7 text-xs"
          />
        </div>

        <div className="max-h-72 divide-y divide-border/40 overflow-y-auto rounded-lg border border-border/60 bg-background/50">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-[11px] text-muted-foreground">
              {t('preferences.shortcuts.empty')}
            </div>
          ) : (
            filtered.map(cmd => {
              const label = getCommandLabel(cmd, t)
              const group = cmd.groupKey
                ? resolvePluginText(
                    t,
                    cmd.pluginId,
                    cmd.groupKey,
                    cmd.group ?? 'other'
                  )
                : t(`commands.group.${cmd.group ?? 'other'}`, {
                    defaultValue: cmd.group ?? 'Other',
                  })

              return (
                <div
                  key={cmd.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">
                      {label}
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {group}
                    </div>
                  </div>
                  <Kbd className="h-5 shrink-0 px-1.5 text-[10px]">
                    {cmd.shortcut}
                  </Kbd>
                </div>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
