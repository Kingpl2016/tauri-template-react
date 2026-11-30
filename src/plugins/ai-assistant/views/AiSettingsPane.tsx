import { Activity, startTransition, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { useAiStore } from '../store'
import { McpSettingsTab } from './settings/McpSettingsTab'
import { ProvidersSettingsTab } from './settings/ProvidersSettingsTab'
import { SafetySettingsTab } from './settings/SafetySettingsTab'
import { SkillsSettingsTab } from './settings/SkillsSettingsTab'

type SettingsTab = 'providers' | 'skills' | 'mcp' | 'safety'

export function AiSettingsPane({ app }: { app: PluginApp }) {
  const { t } = usePluginTranslation('ai-assistant')
  const [tab, setTab] = useState<SettingsTab>('providers')
  const config = useAiStore(state => state.config)
  const skills = useAiStore(state => state.skills)

  const tabs: { id: SettingsTab; label: string }[] = [
    {
      id: 'providers',
      label: t('settings.tabs.providers', { count: config.providers.length }),
    },
    {
      id: 'skills',
      label: t('settings.tabs.skills', {
        count: skills.filter(s => s.enabled).length,
      }),
    },
    {
      id: 'mcp',
      label: t('settings.tabs.mcp', { count: config.mcpServers.length }),
    },
    { id: 'safety', label: t('settings.tabs.safety') },
  ]

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5">
          {tabs.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => startTransition(() => setTab(item.id))}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs transition-all',
                tab === item.id
                  ? 'bg-canvas font-medium text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
          onClick={() => void app.config.openDir()}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          config/ai.json
        </Button>
      </div>

      <Activity mode={tab === 'providers' ? 'visible' : 'hidden'}>
        <ProvidersSettingsTab config={config} />
      </Activity>
      <Activity mode={tab === 'skills' ? 'visible' : 'hidden'}>
        <SkillsSettingsTab app={app} skills={skills} />
      </Activity>
      <Activity mode={tab === 'mcp' ? 'visible' : 'hidden'}>
        <McpSettingsTab app={app} servers={config.mcpServers} />
      </Activity>
      <Activity mode={tab === 'safety' ? 'visible' : 'hidden'}>
        <SafetySettingsTab config={config} />
      </Activity>
    </div>
  )
}
