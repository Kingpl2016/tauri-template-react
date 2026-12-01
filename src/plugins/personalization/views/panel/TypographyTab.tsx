import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { MONO_FONT_STACKS, UI_FONT_STACKS } from '../../presets'
import { usePersonalizationStore } from '../../store'
import {
  DEFAULT_PERSONALIZATION_CONFIG,
  type FontFamilyPreset,
  type MonoFontPreset,
  type PersonalizationConfig,
} from '../../types'
import { SettingRow, SettingsSection, SliderSettingRow } from './primitives'

function FontStackSelect<T extends string>({
  label,
  value,
  stacks,
  onChange,
}: {
  label: string
  value: T
  stacks: Record<T, { label: string }>
  onChange: (next: T) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={event => onChange(event.target.value as T)}
      className="h-8 w-44 rounded-lg border border-border/70 bg-canvas px-2 text-xs text-foreground outline-none focus:border-brand"
    >
      {(Object.entries(stacks) as [T, { label: string }][]).map(
        ([key, item]) => (
          <option key={key} value={key}>
            {item.label}
          </option>
        )
      )}
    </select>
  )
}

export function TypographyTab({
  t,
  config,
  onSchedulePatch,
}: {
  t: (key: string) => string
  config: PersonalizationConfig
  onSchedulePatch: (patch: Partial<PersonalizationConfig>) => void
}) {
  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('typography')}
        description={t('typographyDesc')}
      >
        <SettingRow label={t('uiFont')}>
          <FontStackSelect<FontFamilyPreset>
            label={t('uiFont')}
            value={config.uiFont}
            stacks={UI_FONT_STACKS}
            onChange={uiFont =>
              usePersonalizationStore.getState().updateConfig({ uiFont })
            }
          />
        </SettingRow>
        <SettingRow label={t('monoFont')}>
          <FontStackSelect<MonoFontPreset>
            label={t('monoFont')}
            value={config.monoFont}
            stacks={MONO_FONT_STACKS}
            onChange={monoFont =>
              usePersonalizationStore.getState().updateConfig({ monoFont })
            }
          />
        </SettingRow>
        <SettingRow label={t('customUiFont')}>
          <Input
            value={config.customUiFont}
            onChange={event =>
              usePersonalizationStore
                .getState()
                .updateConfig({ customUiFont: event.target.value })
            }
            placeholder={t('customFontPlaceholder')}
            className="h-8 w-44 text-xs"
          />
        </SettingRow>
        <SettingRow label={t('customMonoFont')}>
          <Input
            value={config.customMonoFont}
            onChange={event =>
              usePersonalizationStore
                .getState()
                .updateConfig({ customMonoFont: event.target.value })
            }
            placeholder={t('customMonoPlaceholder')}
            className="h-8 w-44 font-mono text-xs"
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title={t('typographyMetrics')}
        description={t('typographyMetricsDesc')}
      >
        <SliderSettingRow
          label={t('fontSize')}
          displayValue={`${config.fontSizePx}px`}
          value={config.fontSizePx}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.fontSizePx}
          min={12}
          max={18}
          step={1}
          resetLabel={t('resetDefaults')}
          onChange={fontSizePx => onSchedulePatch({ fontSizePx })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              fontSizePx: DEFAULT_PERSONALIZATION_CONFIG.fontSizePx,
            })
          }
        />

        <SliderSettingRow
          label={t('lineHeight')}
          displayValue={config.lineHeightScale.toFixed(2)}
          value={config.lineHeightScale}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.lineHeightScale}
          min={1.3}
          max={1.8}
          step={0.05}
          resetLabel={t('resetDefaults')}
          onChange={lineHeightScale => onSchedulePatch({ lineHeightScale })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              lineHeightScale: DEFAULT_PERSONALIZATION_CONFIG.lineHeightScale,
            })
          }
        />

        <SliderSettingRow
          label={t('letterSpacing')}
          displayValue={`${config.letterSpacingEm >= 0 ? '+' : ''}${config.letterSpacingEm.toFixed(3)}em`}
          value={config.letterSpacingEm}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.letterSpacingEm}
          min={-0.02}
          max={0.05}
          step={0.005}
          resetLabel={t('resetDefaults')}
          onChange={letterSpacingEm => onSchedulePatch({ letterSpacingEm })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              letterSpacingEm: DEFAULT_PERSONALIZATION_CONFIG.letterSpacingEm,
            })
          }
        />

        <SettingRow
          label={t('codeLigatures')}
          description={t('codeLigaturesDesc')}
        >
          <Switch
            checked={config.codeLigatures}
            onCheckedChange={codeLigatures =>
              usePersonalizationStore.getState().updateConfig({ codeLigatures })
            }
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
