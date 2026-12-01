import { Activity, startTransition, useState } from 'react'
import {
  Cpu,
  FolderOpen,
  Plug,
  Settings2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { SidebarNav, type SidebarNavItem } from '@/shared/components/SidebarNav'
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

  const navItems: readonly SidebarNavItem<SettingsTab>[] = [
    {
      id: 'providers',
      label: t('settings.nav.providers'),
      icon: Cpu,
      badge: config.providers.length,
    },
    {
      id: 'skills',
      label: t('settings.nav.skills'),
      icon: Sparkles,
      badge: skills.filter(s => s.enabled).length,
    },
    {
      id: 'mcp',
      label: t('settings.nav.mcp'),
      icon: Plug,
      badge: config.mcpServers.length,
    },
    {
      id: 'safety',
      label: t('settings.nav.safety'),
      icon: ShieldCheck,
    },
  ]

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-canvas text-xs">
      <SidebarNav
        ariaLabel={t('settingsTitle')}
        header={
          <div className="flex items-center gap-2 px-1.5 py-1">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Settings2 className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-foreground">
                {t('settingsTitle')}
              </div>
              <div className="truncate text-[10px] text-muted-foreground">
                {t('title')}
              </div>
            </div>
          </div>
        }
        items={navItems}
        value={tab}
        onChange={next => startTransition(() => setTab(next))}
        footer={
          <button
            type="button"
            onClick={() => void app.config.openDir()}
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate font-mono">config/ai.json</span>
          </button>
        }
      />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-5">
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
      </main>
    </div>
  )
}
