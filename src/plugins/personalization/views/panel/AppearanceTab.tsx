import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { SegmentedRadioGroup } from '@/shared/components/SegmentedRadioGroup'
import { cn } from '@/shared/lib/utils'
import { QUICK_ACCENT_SWATCHES, THEME_PACKS } from '../../presets'
import { usePersonalizationStore } from '../../store'
import { isValidHexColor, type PersonalizationConfig } from '../../types'
import { ThemeSkeletonPreview } from './ThemePreviewWidgets'

function getRelativeLuminance(hex: string): number | null {
  const clean = hex.trim().replace('#', '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map(c => c + c)
          .join('')
      : clean
  if (normalized.length !== 6) return null
  const r = parseInt(normalized.slice(0, 2), 16) / 255
  const g = parseInt(normalized.slice(2, 4), 16) / 255
  const b = parseInt(normalized.slice(4, 6), 16) / 255
  const lin = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function AppearanceTab({
  t,
  isZh,
  config,
  activeThemeMode,
  isDarkPreview,
  hexDraft,
  onModeChange,
  onHexChange,
}: {
  t: (key: string) => string
  isZh: boolean
  config: PersonalizationConfig
  activeThemeMode: 'light' | 'dark' | 'system'
  isDarkPreview: boolean
  hexDraft: string
  onModeChange: (mode: 'light' | 'dark' | 'system') => void
  onHexChange: (value: string) => void
}) {
  const accentLuminance = config.customAccentHex
    ? getRelativeLuminance(config.customAccentHex)
    : null
  const isLowContrastAccent =
    accentLuminance !== null &&
    (isDarkPreview ? accentLuminance < 0.08 : accentLuminance > 0.72)

  return (
    <>
      <section className="space-y-1.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('colorMode')}
        </div>
        <SegmentedRadioGroup<'light' | 'dark' | 'system'>
          ariaLabel={t('colorMode')}
          variant="grid"
          columnsClassName="grid-cols-3 bg-muted/40"
          itemClassName="gap-1 py-1 text-[11px]"
          value={activeThemeMode}
          options={[
            { value: 'light', label: t('modeLight'), icon: Sun },
            { value: 'dark', label: t('modeDark'), icon: Moon },
            { value: 'system', label: t('modeSystem'), icon: Monitor },
          ]}
          onChange={onModeChange}
        />
      </section>

      <section className="space-y-1.5">
        <div className="text-[11px] font-medium text-muted-foreground">
          {t('themePacks')}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PACKS.map(pack => {
            const active = config.themePack === pack.id
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() =>
                  usePersonalizationStore.getState().updateConfig({
                    themePack: pack.id,
                    customAccentHex: null,
                  })
                }
                className={cn(
                  'flex flex-col gap-1.5 rounded-lg border p-1.5 text-start transition-all',
                  active
                    ? 'border-brand bg-brand-soft/50 ring-1 ring-brand/40'
                    : 'border-border/70 bg-card/60 hover:border-border hover:bg-accent/50'
                )}
              >
                <ThemeSkeletonPreview
                  pack={pack}
                  isDarkPreview={isDarkPreview}
                />
                <div className="flex items-center justify-between gap-1 px-0.5">
                  <span className="truncate text-[11px] font-medium text-foreground">
                    {isZh ? pack.nameZh : pack.name}
                  </span>
                  {active && <Check className="h-3 w-3 shrink-0 text-brand" />}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border border-border/70 bg-card/50 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            {t('customAccent')}
          </span>
          <div className="flex items-center gap-2">
            {config.customAccentHex && (
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px]',
                  isLowContrastAccent
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                )}
              >
                {isLowContrastAccent ? t('contrastLow') : t('contrastHigh')}
              </span>
            )}
            {config.customAccentHex && (
              <button
                type="button"
                onClick={() =>
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ customAccentHex: null })
                }
                className="text-[10px] text-brand hover:underline"
              >
                {t('usePackDefault')}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={t('customAccent')}
            value={
              config.customAccentHex && isValidHexColor(config.customAccentHex)
                ? config.customAccentHex
                : '#6366f1'
            }
            onChange={e => onHexChange(e.target.value)}
            className="h-7 w-8 shrink-0 cursor-pointer rounded border border-border/70 bg-transparent p-0.5"
          />
          <Input
            value={hexDraft}
            onChange={e => onHexChange(e.target.value)}
            placeholder="#6366f1"
            className="h-7 font-mono text-[11px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_ACCENT_SWATCHES.map(hex => {
            const active =
              config.customAccentHex?.toLowerCase() === hex.toLowerCase()
            return (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={hex}
                onClick={() => onHexChange(hex)}
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full border border-foreground/15 transition-transform hover:scale-110',
                  active &&
                    'ring-2 ring-foreground ring-offset-1 ring-offset-canvas'
                )}
                style={{ backgroundColor: hex }}
              >
                {active && <Check className="h-3 w-3 text-white" />}
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}
