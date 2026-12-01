import { useRef, type ChangeEvent } from 'react'
import { Ban, Check, ImagePlus, Trash2 } from 'lucide-react'
import type { PluginApp } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { compressWallpaperFile } from '../../lib/compress-image'
import { WALLPAPER_PRESETS } from '../../presets'
import { usePersonalizationStore } from '../../store'
import {
  DEFAULT_PERSONALIZATION_CONFIG,
  type PersonalizationConfig,
} from '../../types'
import { SettingsSection, SliderSettingRow } from './primitives'

export function BackgroundTab({
  t,
  isZh,
  app,
  config,
  onSchedulePatch,
}: {
  t: (key: string) => string
  isZh: boolean
  app: PluginApp
  config: PersonalizationConfig
  onSchedulePatch: (patch: Partial<PersonalizationConfig>) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isCustomImage = Boolean(
    config.backgroundImage?.startsWith('data:image/')
  )

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const dataUrl = await compressWallpaperFile(file)
      usePersonalizationStore
        .getState()
        .updateConfig({ backgroundImage: dataUrl })
    } catch {
      app.toast(t('wallpaperErrorToast'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('wallpaperSection')}
        description={t('wallpaperSectionDesc')}
        action={
          <div className="flex items-center gap-1.5">
            {config.backgroundImage && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ backgroundImage: null })
                }
                className="h-7 gap-1 text-[11px] text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" />
                <span>{t('wallpaperClear')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 gap-1.5 text-[11px]"
            >
              <ImagePlus className="h-3.5 w-3.5 text-brand" />
              <span>{t('wallpaperUpload')}</span>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={event => void handleFileChange(event)}
              className="hidden"
            />
          </div>
        }
        bare
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() =>
              usePersonalizationStore
                .getState()
                .updateConfig({ backgroundImage: null })
            }
            className={cn(
              'relative flex flex-col gap-2 rounded-xl border p-2 text-start transition-all',
              config.backgroundImage === null
                ? 'border-brand bg-brand-soft/45 ring-2 ring-brand/25'
                : 'border-border/70 bg-card/65 hover:border-border hover:bg-accent/40'
            )}
          >
            <div className="flex h-14 w-full items-center justify-center rounded-lg border border-dashed border-border bg-shell/70 text-muted-foreground">
              <Ban className="h-4 w-4" />
            </div>
            <span className="truncate px-0.5 text-xs font-medium text-foreground">
              {t('wallpaperNone')}
            </span>
          </button>

          {WALLPAPER_PRESETS.map(preset => {
            const key = `preset:${preset.id}`
            const active = config.backgroundImage === key
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ backgroundImage: key })
                }
                className={cn(
                  'relative flex flex-col gap-2 rounded-xl border p-2 text-start transition-all',
                  active
                    ? 'border-brand bg-brand-soft/45 ring-2 ring-brand/25'
                    : 'border-border/70 bg-card/65 hover:border-border hover:bg-accent/40'
                )}
              >
                <div
                  className="h-14 w-full rounded-lg border border-white/10"
                  style={{ backgroundImage: preset.cssImage }}
                />
                <span className="truncate px-0.5 text-xs font-medium text-foreground">
                  {isZh ? preset.nameZh : preset.name}
                </span>
                {active && (
                  <span className="absolute top-3 end-3 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xs">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            )
          })}

          {isCustomImage && config.backgroundImage && (
            <div className="relative flex flex-col gap-2 rounded-xl border border-brand bg-brand-soft/45 p-2 ring-2 ring-brand/25">
              <div
                className="h-14 w-full rounded-lg border border-white/10 bg-cover bg-center"
                style={{ backgroundImage: `url("${config.backgroundImage}")` }}
              />
              <span className="truncate px-0.5 text-xs font-medium text-foreground">
                {t('wallpaperActiveCustom')}
              </span>
              <span className="absolute top-3 end-3 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xs">
                <Check className="h-2.5 w-2.5" />
              </span>
            </div>
          )}
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('wallpaperTuning')}
        description={t('wallpaperTuningDesc')}
      >
        <SliderSettingRow
          label={t('backgroundDim')}
          displayValue={`${Math.round(config.backgroundDim * 100)}%`}
          value={config.backgroundDim}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.backgroundDim}
          min={0}
          max={0.9}
          step={0.05}
          resetLabel={t('resetDefaults')}
          onChange={backgroundDim => onSchedulePatch({ backgroundDim })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              backgroundDim: DEFAULT_PERSONALIZATION_CONFIG.backgroundDim,
            })
          }
        />

        <SliderSettingRow
          label={t('backgroundBlur')}
          displayValue={`${config.backgroundBlur}px`}
          value={config.backgroundBlur}
          defaultValue={DEFAULT_PERSONALIZATION_CONFIG.backgroundBlur}
          min={0}
          max={40}
          step={1}
          resetLabel={t('resetDefaults')}
          onChange={backgroundBlur => onSchedulePatch({ backgroundBlur })}
          onReset={() =>
            usePersonalizationStore.getState().updateConfig({
              backgroundBlur: DEFAULT_PERSONALIZATION_CONFIG.backgroundBlur,
            })
          }
        />
      </SettingsSection>
    </div>
  )
}
