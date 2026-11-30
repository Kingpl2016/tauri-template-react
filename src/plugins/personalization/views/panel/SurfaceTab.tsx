import type { PluginApp, UIDensity } from '@app/plugin'
import { Switch } from '@/components/ui/switch'
import {
  SegmentedRadioGroup,
  type SegmentedOption,
} from '@/shared/components/SegmentedRadioGroup'
import { cn } from '@/shared/lib/utils'
import { usePersonalizationStore } from '../../store'
import type {
  BorderContrast,
  PersonalizationConfig,
  ShadowLevel,
  SurfaceStyle,
} from '../../types'

function SegmentedOptionRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (next: T) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-muted-foreground">
        {label}
      </div>
      <SegmentedRadioGroup
        ariaLabel={label}
        variant="grid"
        columnsClassName={
          options.length === 2
            ? 'grid-cols-2 bg-muted/40'
            : 'grid-cols-3 bg-muted/40'
        }
        itemClassName="py-1 text-[11px]"
        value={value}
        options={options}
        onChange={onChange}
      />
    </div>
  )
}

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
    <>
      <section className="space-y-3 rounded-lg border border-border/70 bg-card/50 p-2.5">
        <SegmentedOptionRow<SurfaceStyle>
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

        <SegmentedOptionRow<ShadowLevel>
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

        <SegmentedOptionRow<BorderContrast>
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">{t('borderRadius')}</span>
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
          </div>
          <input
            type="range"
            aria-label={t('borderRadius')}
            min={0}
            max={16}
            step={1}
            value={config.borderRadiusPx}
            onChange={e =>
              onSchedulePatch({ borderRadiusPx: Number(e.target.value) })
            }
            className="w-full accent-brand"
          />
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border/70 bg-card/50 p-2.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('shellIntegration')}
        </div>

        <SegmentedOptionRow<UIDensity>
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

        <SegmentedOptionRow<'floating' | 'flush'>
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

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div>
            <div className="text-[11px] font-medium text-foreground">
              {t('squareCorners')}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {t('squareCornersDesc')}
            </div>
          </div>
          <Switch
            checked={squareCorners}
            onCheckedChange={checked => {
              onSquareCornersChange(checked)
              app.ui.layout.setSquareCorners(checked)
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-foreground">
              {t('reducedMotion')}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {t('reducedMotionDesc')}
            </div>
          </div>
          <Switch
            checked={config.reducedMotion}
            onCheckedChange={checked =>
              usePersonalizationStore
                .getState()
                .updateConfig({ reducedMotion: checked })
            }
          />
        </div>
      </section>
    </>
  )
}
