import { Brain, CheckCircle2, Shield, Sparkles } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useAiStore } from '../../store'
import type { AiConfigFile } from '../../types'

type BooleanConfigKey =
  | 'autoApproveSafeUi'
  | 'autoApproveCommands'
  | 'enableThinking'
  | 'autoTitleWithFastModel'

const SAFETY_TOGGLES: readonly {
  key: BooleanConfigKey
  titleKey: string
  descKey: string
  icon: typeof Brain
  iconClass: string
}[] = [
  {
    key: 'autoApproveSafeUi',
    titleKey: 'settings.safety.autoApproveUi',
    descKey: 'settings.safety.autoApproveUiDesc',
    icon: CheckCircle2,
    iconClass: 'text-emerald-500',
  },
  {
    key: 'autoApproveCommands',
    titleKey: 'settings.safety.autoApproveCommands',
    descKey: 'settings.safety.autoApproveCommandsDesc',
    icon: Shield,
    iconClass: 'text-amber-500',
  },
  {
    key: 'enableThinking',
    titleKey: 'settings.safety.enableThinking',
    descKey: 'settings.safety.enableThinkingDesc',
    icon: Brain,
    iconClass: 'text-brand',
  },
  {
    key: 'autoTitleWithFastModel',
    titleKey: 'settings.safety.autoTitleWithFast',
    descKey: 'settings.safety.autoTitleWithFastDesc',
    icon: Sparkles,
    iconClass: 'text-brand',
  },
] as const

export function SafetySettingsTab({ config }: { config: AiConfigFile }) {
  const { t } = usePluginTranslation('ai-assistant')

  return (
    <div className="space-y-4">
      <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
        {SAFETY_TOGGLES.map(item => {
          const Icon = item.icon
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 p-3.5"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Icon className={`h-3.5 w-3.5 ${item.iconClass}`} />
                  {t(item.titleKey)}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t(item.descKey)}
                </p>
              </div>
              <Switch
                checked={config[item.key]}
                onCheckedChange={checked =>
                  void useAiStore.getState().updateConfig(prev => ({
                    ...prev,
                    [item.key]: checked,
                  }))
                }
              />
            </div>
          )
        })}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium">
          {t('settings.safety.systemPrompt')}
        </Label>
        <Textarea
          rows={4}
          value={config.systemPrompt}
          onChange={e =>
            void useAiStore.getState().updateConfig(
              prev => ({
                ...prev,
                systemPrompt: e.target.value,
              }),
              { debounceSave: true }
            )
          }
          className="text-xs leading-relaxed"
        />
      </div>
    </div>
  )
}
