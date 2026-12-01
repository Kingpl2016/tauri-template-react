import { useState } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import { usePersonalizationStore } from '../../store'
import type { MotionSpeed, PersonalizationConfig } from '../../types'
import { SegmentedSettingRow, SettingRow, SettingsSection } from './primitives'

export function MotionTab({
  t,
  config,
}: {
  t: (key: string) => string
  config: PersonalizationConfig
}) {
  const [shifted, setShifted] = useState(false)

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('motionSection')}
        description={t('motionSectionDesc')}
      >
        <SettingRow
          label={t('reducedMotion')}
          description={t('reducedMotionDesc')}
        >
          <Switch
            checked={config.reducedMotion}
            onCheckedChange={reducedMotion =>
              usePersonalizationStore.getState().updateConfig({ reducedMotion })
            }
          />
        </SettingRow>

        <SegmentedSettingRow<MotionSpeed>
          label={t('motionSpeed')}
          value={config.motionSpeed}
          options={[
            { value: 'slow', label: t('motionSlow') },
            { value: 'normal', label: t('motionNormal') },
            { value: 'fast', label: t('motionFast') },
          ]}
          onChange={motionSpeed =>
            usePersonalizationStore.getState().updateConfig({ motionSpeed })
          }
        />

        <SettingRow label={t('motionPreviewLabel')} vertical>
          <div className="flex items-center gap-3">
            <div className="relative h-8 flex-1 overflow-hidden rounded-lg border border-border/70 bg-muted/50 p-1">
              <div
                className={cn(
                  'h-full w-1/3 rounded-md bg-brand shadow-xs transition-transform',
                  shifted ? 'translate-x-[195%]' : 'translate-x-0'
                )}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShifted(prev => !prev)}
              className="h-8 shrink-0 gap-1.5 text-xs"
            >
              <Play className="h-3 w-3 text-brand" />
              <span>{t('motionPreviewTrigger')}</span>
            </Button>
          </div>
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
