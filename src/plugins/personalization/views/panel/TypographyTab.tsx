import { Minus, Plus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { MONO_FONT_STACKS, UI_FONT_STACKS } from '../../presets'
import { usePersonalizationStore } from '../../store'
import type {
  FontFamilyPreset,
  MonoFontPreset,
  PersonalizationConfig,
} from '../../types'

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
    <label className="space-y-1">
      <span className="block text-[10px] text-muted-foreground">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={e => onChange(e.target.value as T)}
        className="h-7 w-full rounded-md border border-border/70 bg-canvas px-1.5 text-[11px] text-foreground outline-none"
      >
        {(Object.entries(stacks) as [T, { label: string }][]).map(
          ([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          )
        )}
      </select>
    </label>
  )
}

export function TypographyTab({
  t,
  config,
}: {
  t: (key: string) => string
  config: PersonalizationConfig
}) {
  return (
    <>
      <section className="space-y-3 rounded-lg border border-border/70 bg-card/50 p-2.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('typography')}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <FontStackSelect<FontFamilyPreset>
            label={t('uiFont')}
            value={config.uiFont}
            stacks={UI_FONT_STACKS}
            onChange={uiFont =>
              usePersonalizationStore.getState().updateConfig({ uiFont })
            }
          />
          <FontStackSelect<MonoFontPreset>
            label={t('monoFont')}
            value={config.monoFont}
            stacks={MONO_FONT_STACKS}
            onChange={monoFont =>
              usePersonalizationStore.getState().updateConfig({ monoFont })
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-2">
          <label className="space-y-1">
            <span className="block text-[10px] text-muted-foreground">
              {t('customUiFont')}
            </span>
            <Input
              value={config.customUiFont}
              onChange={e =>
                usePersonalizationStore
                  .getState()
                  .updateConfig({ customUiFont: e.target.value })
              }
              placeholder={t('customFontPlaceholder')}
              className="h-7 text-[11px]"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] text-muted-foreground">
              {t('customMonoFont')}
            </span>
            <Input
              value={config.customMonoFont}
              onChange={e =>
                usePersonalizationStore
                  .getState()
                  .updateConfig({ customMonoFont: e.target.value })
              }
              placeholder={t('customMonoPlaceholder')}
              className="h-7 font-mono text-[11px]"
            />
          </label>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">{t('fontSize')}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  usePersonalizationStore.getState().updateConfig({
                    fontSizePx: Math.max(12, config.fontSizePx - 1),
                  })
                }
                aria-label="-"
                className="flex h-5 w-5 items-center justify-center rounded border border-border/60 text-muted-foreground hover:bg-foreground/6"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>
              <span className="w-9 text-center font-mono text-foreground tabular-nums">
                {config.fontSizePx}px
              </span>
              <button
                type="button"
                onClick={() =>
                  usePersonalizationStore.getState().updateConfig({
                    fontSizePx: Math.min(18, config.fontSizePx + 1),
                  })
                }
                aria-label="+"
                className="flex h-5 w-5 items-center justify-center rounded border border-border/60 text-muted-foreground hover:bg-foreground/6"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
          <input
            type="range"
            aria-label={t('fontSize')}
            min={12}
            max={18}
            step={1}
            value={config.fontSizePx}
            onChange={e =>
              usePersonalizationStore.getState().updateConfig({
                fontSizePx: Number(e.target.value),
              })
            }
            className="w-full accent-brand"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">{t('lineHeight')}</span>
            <span className="font-mono text-foreground tabular-nums">
              {config.lineHeightScale.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            aria-label={t('lineHeight')}
            min={1.3}
            max={1.8}
            step={0.05}
            value={config.lineHeightScale}
            onChange={e =>
              usePersonalizationStore.getState().updateConfig({
                lineHeightScale: Number(e.target.value),
              })
            }
            className="w-full accent-brand"
          />
        </div>
      </section>

      <section className="space-y-1.5 rounded-lg border border-border/70 bg-card/60 p-2.5">
        <div className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('sampleTitle')}
        </div>
        <p
          className="text-xs text-foreground"
          style={{ lineHeight: config.lineHeightScale }}
        >
          {t('sampleBody')}
        </p>
        <code className="block rounded bg-muted/70 px-2 py-1 font-mono text-[11px] text-brand">
          const theme = &apos;{config.themePack}&apos;; // {config.fontSizePx}px
        </code>
      </section>
    </>
  )
}
