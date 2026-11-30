import { Slash, Wrench } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import type { AiMcpServerConfig, ParsedSkill } from '../../types'

export function SkillMenuPopover({
  open,
  onOpenChange,
  enabledSkillsCount,
  filteredSkills,
  selectedSkill,
  onSelectSkill,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  enabledSkillsCount: number
  filteredSkills: readonly ParsedSkill[]
  selectedSkill: ParsedSkill | null
  onSelectSkill: (skill: ParsedSkill) => void
}) {
  const { t } = usePluginTranslation('ai-assistant')

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('input.selectSkillTitle')}
          className={cn(
            'flex h-6 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] transition-colors',
            selectedSkill
              ? 'border-brand/40 bg-brand-soft text-brand'
              : 'border-border/60 bg-background/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <Slash className="h-2.5 w-2.5" />
          <span className="tabular-nums">{enabledSkillsCount}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-1.5">
        <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground">
          {t('input.availableSkills')}
        </div>
        {filteredSkills.length === 0 ? (
          <div className="px-2 py-2 text-[11px] text-muted-foreground">
            {t('input.noMatchingSkills')}
          </div>
        ) : (
          <div className="max-h-48 space-y-0.5 overflow-y-auto">
            {filteredSkills.map(skill => (
              <button
                key={skill.dirName}
                type="button"
                onClick={() => onSelectSkill(skill)}
                className="flex w-full flex-col rounded-md px-2 py-1.5 text-start transition-colors hover:bg-accent"
              >
                <span className="text-xs font-medium text-foreground">
                  /{skill.name}
                </span>
                <span className="line-clamp-1 text-[10px] text-muted-foreground">
                  {skill.description || t('input.noDescription')}
                </span>
              </button>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function McpServerPopover({
  mcpServers,
}: {
  mcpServers: readonly AiMcpServerConfig[]
}) {
  const { t } = usePluginTranslation('ai-assistant')

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('input.mcpCountTitle', {
            count: mcpServers.length,
          })}
          className="flex h-6 items-center gap-0.5 rounded-lg border border-border/60 px-1.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <Wrench className="h-2.5 w-2.5" />
          {mcpServers.length > 0 && (
            <span className="tabular-nums text-brand">{mcpServers.length}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 space-y-1.5 p-2 text-xs">
        <div className="text-[11px] font-medium text-foreground">
          {t('input.mcpMountedTitle', { count: mcpServers.length })}
        </div>
        {mcpServers.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            {t('input.mcpEmptyHint')}
          </p>
        ) : (
          <div className="space-y-1">
            {mcpServers.map(srv => (
              <div
                key={srv.id}
                className="flex items-center justify-between rounded bg-muted/50 px-2 py-1 text-[11px]"
              >
                <span className="truncate font-medium">{srv.name}</span>
                <span className="text-[10px] text-muted-foreground uppercase">
                  {srv.transport}
                </span>
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
