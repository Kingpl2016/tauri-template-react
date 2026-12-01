import { Check, Pipette } from 'lucide-react'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import { QUICK_ACCENT_SWATCHES, THEME_PACKS } from '../../presets'
import { usePersonalizationStore } from '../../store'
import { isValidHexColor, type PersonalizationConfig } from '../../types'
import { SettingRow, SettingsSection } from './primitives'
import { ColorModeCard, ThemeSkeletonPreview } from './ThemePreviewWidgets'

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
    <div className="space-y-6">
      <SettingsSection
        title={t('colorMode')}
        description={t('colorModeDesc')}
        bare
      >
        <div
          role="radiogroup"
          aria-label={t('colorMode')}
          className="grid grid-cols-3 gap-2.5"
        >
          <ColorModeCard
            mode="light"
            label={t('modeLight')}
            active={activeThemeMode === 'light'}
            onSelect={() => onModeChange('light')}
          />
          <ColorModeCard
            mode="dark"
            label={t('modeDark')}
            active={activeThemeMode === 'dark'}
            onSelect={() => onModeChange('dark')}
          />
          <ColorModeCard
            mode="system"
            label={t('modeSystem')}
            active={activeThemeMode === 'system'}
            onSelect={() => onModeChange('system')}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('themePacks')}
        description={t('themePacksDesc')}
        bare
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                  'group relative flex flex-col gap-2 rounded-xl border p-2 text-start transition-all',
                  active
                    ? 'border-brand bg-brand-soft/45 ring-2 ring-brand/25'
                    : 'border-border/70 bg-card/65 hover:border-border hover:bg-accent/40'
                )}
              >
                <ThemeSkeletonPreview
                  pack={pack}
                  isDarkPreview={isDarkPreview}
                />
                <div className="flex items-center justify-between gap-1.5 px-0.5">
                  <span className="truncate text-xs font-medium text-foreground">
                    {isZh ? pack.nameZh : pack.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {pack.previewSwatches.map(swatch => (
                      <span
                        key={swatch}
                        className="h-2 w-2 rounded-full border border-foreground/15"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </span>
                </div>
                {active && (
                  <span className="absolute top-3 end-3 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xs">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('customAccent')}
        description={t('customAccentDesc')}
        action={
          <div className="flex items-center gap-2">
            {config.customAccentHex && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-medium',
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
                className="text-[11px] font-medium text-brand hover:underline"
              >
                {t('usePackDefault')}
              </button>
            )}
          </div>
        }
      >
        <SettingRow label={t('customAccent')} vertical>
          <div className="flex flex-wrap items-center gap-2">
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
                    'flex h-6 w-6 items-center justify-center rounded-full border border-foreground/15 transition-transform hover:scale-110',
                    active &&
                      'ring-2 ring-foreground ring-offset-2 ring-offset-card'
                  )}
                  style={{ backgroundColor: hex }}
                >
                  {active && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              )
            })}

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border/80 bg-canvas px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <Pipette className="h-3 w-3 text-brand" />
                  <span>
                    {config.customAccentHex ?? t('customColorPicker')}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 space-y-2.5 p-3">
                <div className="text-xs font-medium text-foreground">
                  {t('customColorPicker')}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={t('customAccent')}
                    value={
                      config.customAccentHex &&
                      isValidHexColor(config.customAccentHex)
                        ? config.customAccentHex
                        : '#6366f1'
                    }
                    onChange={event => onHexChange(event.target.value)}
                    className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border/70 bg-transparent p-0.5"
                  />
                  <Input
                    value={hexDraft}
                    onChange={event => onHexChange(event.target.value)}
                    placeholder="#6366f1"
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
