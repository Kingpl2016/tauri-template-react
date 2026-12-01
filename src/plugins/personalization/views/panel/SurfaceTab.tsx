import type { PluginApp, UIDensity } from '@app/plugin'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import { usePersonalizationStore } from '../../store'
import {
  DEFAULT_PERSONALIZATION_CONFIG,
  type BorderContrast,
  type PersonalizationConfig,
  type ShadowLevel,
  type SurfaceStyle,
} from '../../types'
import {
  SegmentedSettingRow,
  SettingRow,
  SettingsSection,
  SliderSettingRow,
} from './primitives'

export function SurfaceTab({
  t,
  app,
  config,
  uiDensity,
  canvasStyle,
  squareCorners,
  onDensityChange,
  onCanvasStyleChange,
  onSquareCornersChange,
  onSchedulePatch,
}: {
  t: (key: string) => string
  app: PluginApp
  config: PersonalizationConfig
  uiDensity: UIDensity
  canvasStyle: 'floating' | 'flush'
  squareCorners: boolean
  onDensityChange: (density: UIDensity) => void
  onCanvasStyleChange: (style: 'floating' | 'flush') => void
  onSquareCornersChange: (checked: boolean) => void
  onSchedulePatch: (patch: Partial<PersonalizationConfig>) => void
}) {
  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('surfaceSection')}
        description={t('surfaceSectionDesc')}
      >
        <SegmentedSettingRow<SurfaceStyle>
          label={t('surfaceStyle')}
          value={config.surfaceStyle}
          options={[
            { value: 'solid', label: t('surfaceSolid') },
            { value: 'glass', label: t('surfaceGlass') },
            { value: 'bordered', label: t('surfaceBordered') },
          ]}
          onChange={surfaceStyle =>
            usePersonalizationStore.getState().updateConfig({ surfaceStyle })
          }
        />

        <SliderSettingRow
          label={t('glassBlur')}
          displayValue={`${config.glassBlur}px`}
          value={config.glassBlur}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.glassBlur}
          min={0}
          max={32}
          step={1}
          resetLabel={t('resetDefaults')}
          onChange={glassBlur => onSchedulePatch({ glassBlur })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              glassBlur: DEFAULT_PERSONALIZATION_CONFIG.glassBlur,
            })
          }
        />

        <SliderSettingRow
          label={t('surfaceOpacity')}
          displayValue={`${Math.round(config.surfaceOpacity * 100)}%`}
          value={config.surfaceOpacity}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.surfaceOpacity}
          min={0.6}
          max={1}
          step={0.02}
          resetLabel={t('resetDefaults')}
          onChange={surfaceOpacity => onSchedulePatch({ surfaceOpacity })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              surfaceOpacity: DEFAULT_PERSONALIZATION_CONFIG.surfaceOpacity,
            })
          }
        />

        <SegmentedSettingRow<ShadowLevel>
          label={t('shadowLevel')}
          value={config.shadowLevel}
          options={[
            { value: 'none', label: t('shadowNone') },
            { value: 'subtle', label: t('shadowSubtle') },
            { value: 'elevated', label: t('shadowElevated') },
          ]}
          onChange={shadowLevel =>
            usePersonalizationStore.getState().updateConfig({ shadowLevel })
          }
        />

        <SegmentedSettingRow<BorderContrast>
          label={t('borderContrast')}
          value={config.borderContrast}
          options={[
            { value: 'soft', label: t('borderSoft') },
            { value: 'normal', label: t('borderNormal') },
            { value: 'strong', label: t('borderStrong') },
          ]}
          onChange={borderContrast =>
            usePersonalizationStore.getState().updateConfig({ borderContrast })
          }
        />

        <SliderSettingRow
          label={t('borderRadius')}
          displayValue={`${config.borderRadiusPx}px`}
          value={config.borderRadiusPx}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.borderRadiusPx}
          min={0}
          max={16}
          step={1}
          resetLabel={t('resetDefaults')}
          extraControls={
            <div className="flex items-center gap-1">
              {([0, 6, 10, 14] as const).map(px => (
                <button
                  key={px}
                  type="button"
                  onClick={() =>
                    usePersonalizationStore
                      .getState()
                      .updateConfig({ borderRadiusPx: px })
                  }
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[10px]',
                    config.borderRadiusPx === px
                      ? 'bg-brand-soft font-medium text-brand'
                      : 'text-muted-foreground hover:bg-foreground/6'
                  )}
                >
                  {px}
                </button>
              ))}
            </div>
          }
          onChange={borderRadiusPx => onSchedulePatch({ borderRadiusPx })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              borderRadiusPx: DEFAULT_PERSONALIZATION_CONFIG.borderRadiusPx,
            })
          }
        />
      </SettingsSection>

      <SettingsSection
        title={t('shellIntegration')}
        description={t('shellIntegrationDesc')}
      >
        <SliderSettingRow
          label={t('uiScale')}
          description={t('uiScaleDesc')}
          displayValue={`${Math.round(config.uiScale * 100)}%`}
          value={config.uiScale}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.uiScale}
          min={0.8}
          max={1.25}
          step={0.05}
          resetLabel={t('resetDefaults')}
          onChange={uiScale => onSchedulePatch({ uiScale })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              uiScale: DEFAULT_PERSONALIZATION_CONFIG.uiScale,
            })
          }
        />

        <SegmentedSettingRow<UIDensity>
          label={t('density')}
          value={uiDensity}
          options={[
            { value: 'compact', label: t('densityCompact') },
            { value: 'default', label: t('densityDefault') },
            { value: 'comfortable', label: t('densityComfortable') },
          ]}
          onChange={density => {
            onDensityChange(density)
            app.ui.layout.setUiDensity(density)
          }}
        />

        <SegmentedSettingRow<'floating' | 'flush'>
          label={t('canvasStyle')}
          value={canvasStyle}
          options={[
            { value: 'floating', label: t('canvasFloating') },
            { value: 'flush', label: t('canvasFlush') },
          ]}
          onChange={style => {
            onCanvasStyleChange(style)
            app.ui.layout.setCanvasStyle(style)
          }}
        />

        <SettingRow
          label={t('squareCorners')}
          description={t('squareCornersDesc')}
        >
          <Switch
            checked={squareCorners}
            onCheckedChange={checked => {
              onSquareCornersChange(checked)
              app.ui.layout.setSquareCorners(checked)
            }}
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
