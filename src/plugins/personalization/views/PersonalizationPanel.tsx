import { useState } from 'react'
import {
  Check,
  Download,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react'
import type { PluginApp } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import {
  MONO_FONT_STACKS,
  QUICK_ACCENT_SWATCHES,
  THEME_PACKS,
  UI_FONT_STACKS,
} from '../presets'
import { usePersonalizationStore } from '../store'
import {
  isValidHexColor,
  type FontFamilyPreset,
  type MonoFontPreset,
} from '../types'

interface PersonalizationPanelProps {
  app: PluginApp
}

export function PersonalizationPanel({ app }: PersonalizationPanelProps) {
  const config = usePersonalizationStore(state => state.config)
  const [hexDraft, setHexDraft] = useState(config.customAccentHex ?? '#6366f1')
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [activeThemeMode, setActiveThemeMode] = useState<
    'light' | 'dark' | 'system'
  >(() => app.ui.layout.getState().theme)

  const isZh = app.i18n.getLanguage().startsWith('zh')
  const t = (key: string) => app.i18n.t(key)
  const layoutPresets = app.ui.layout.listLayoutPresets()
  const activePresetId = app.ui.layout.getState().activeLayoutPresetId

  const handleModeChange = (mode: 'light' | 'dark' | 'system') => {
    setActiveThemeMode(mode)
    app.ui.layout.setTheme(mode)
  }

  const handleHexChange = (value: string) => {
    setHexDraft(value)
    if (isValidHexColor(value)) {
      usePersonalizationStore.getState().updateConfig({
        customAccentHex: value,
      })
    }
  }

  const handleExport = async () => {
    const json = usePersonalizationStore.getState().exportJson()
    try {
      await navigator.clipboard.writeText(json)
      app.toast(t('exportedToast'), 'success')
    } catch {
      setImportText(json)
      setImportOpen(true)
    }
  }

  const handleImport = () => {
    const result = usePersonalizationStore.getState().importJson(importText)
    if (result.ok) {
      app.toast(t('importedToast'), 'success')
      setImportOpen(false)
      setImportText('')
    } else {
      app.toast(t('importErrorToast'), 'error')
    }
  }

  const handleReset = () => {
    usePersonalizationStore.getState().resetConfig()
    setHexDraft('#6366f1')
    app.toast(t('resetToast'), 'info')
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas/40 text-xs">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-soft text-brand">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="font-semibold text-foreground">{t('title')}</div>
              <div className="text-[11px] text-muted-foreground">
                {t('subtitle')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            title={t('resetDefaults')}
            aria-label={t('resetDefaults')}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Light / Dark / System */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('colorMode')}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-border/70 bg-muted/40 p-0.5">
            {(
              [
                { value: 'light', label: t('modeLight'), icon: Sun },
                { value: 'dark', label: t('modeDark'), icon: Moon },
                { value: 'system', label: t('modeSystem'), icon: Monitor },
              ] as const
            ).map(opt => {
              const Icon = opt.icon
              const active = activeThemeMode === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleModeChange(opt.value)}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-md py-1 text-[11px] transition-colors',
                    active
                      ? 'bg-canvas font-medium text-brand shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span>{opt.label}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Theme Packs (2-column compact grid for right drawer) */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('themePacks')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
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
                    'flex flex-col gap-1.5 rounded-lg border p-2 text-start transition-all',
                    active
                      ? 'border-brand bg-brand-soft/60 ring-1 ring-brand/40'
                      : 'border-border/70 bg-card/60 hover:border-border hover:bg-accent/60'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {pack.previewSwatches.map((color, idx) => (
                        <span
                          key={`${pack.id}-${idx}`}
                          className="h-3 w-3 rounded-full border border-foreground/15"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    {active && <Check className="h-3 w-3 text-brand" />}
                  </div>
                  <span className="truncate text-[11px] font-medium text-foreground">
                    {isZh ? pack.nameZh : pack.name}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Custom Accent HEX */}
        <section className="space-y-2 rounded-lg border border-border/70 bg-card/50 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t('customAccent')}
            </span>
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
              onChange={e => handleHexChange(e.target.value)}
              className="h-7 w-8 shrink-0 cursor-pointer rounded border border-border/70 bg-transparent p-0.5"
            />
            <Input
              value={hexDraft}
              onChange={e => handleHexChange(e.target.value)}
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
                  onClick={() => handleHexChange(hex)}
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

        {/* Typography & Geometry */}
        <section className="space-y-3 rounded-lg border border-border/70 bg-card/50 p-2.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('typography')}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="block text-[10px] text-muted-foreground">
                {t('uiFont')}
              </span>
              <select
                aria-label={t('uiFont')}
                value={config.uiFont}
                onChange={e =>
                  usePersonalizationStore.getState().updateConfig({
                    uiFont: e.target.value as FontFamilyPreset,
                  })
                }
                className="h-7 w-full rounded-md border border-border/70 bg-canvas px-1.5 text-[11px] text-foreground outline-none"
              >
                {(
                  Object.entries(UI_FONT_STACKS) as [
                    FontFamilyPreset,
                    { label: string },
                  ][]
                ).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] text-muted-foreground">
                {t('monoFont')}
              </span>
              <select
                aria-label={t('monoFont')}
                value={config.monoFont}
                onChange={e =>
                  usePersonalizationStore.getState().updateConfig({
                    monoFont: e.target.value as MonoFontPreset,
                  })
                }
                className="h-7 w-full rounded-md border border-border/70 bg-canvas px-1.5 text-[11px] text-foreground outline-none"
              >
                {(
                  Object.entries(MONO_FONT_STACKS) as [
                    MonoFontPreset,
                    { label: string },
                  ][]
                ).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">{t('fontSize')}</span>
              <span className="font-mono tabular-nums text-foreground">
                {config.fontSizePx}px
              </span>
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
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">{t('borderRadius')}</span>
              <span className="font-mono tabular-nums text-foreground">
                {config.borderRadiusPx}px
              </span>
            </div>
            <input
              type="range"
              aria-label={t('borderRadius')}
              min={0}
              max={16}
              step={1}
              value={config.borderRadiusPx}
              onChange={e =>
                usePersonalizationStore.getState().updateConfig({
                  borderRadiusPx: Number(e.target.value),
                })
              }
              className="w-full accent-brand"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-0.5">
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

        {/* Quick Layout Presets */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('layoutPresets')}
          </div>
          <div className="flex flex-wrap gap-1">
            {layoutPresets.map(preset => {
              const active = activePresetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => app.ui.layout.applyLayoutPreset(preset.id)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] transition-colors',
                    active
                      ? 'border-brand/30 bg-brand-soft font-medium text-brand'
                      : 'border-border/70 text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                  )}
                >
                  {preset.name}
                </button>
              )
            })}
          </div>
        </section>

        {/* Portable JSON Export / Import */}
        <section className="space-y-2 border-t border-border/60 pt-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('portableConfig')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleExport()}
              className="h-7 gap-1.5 text-[11px]"
            >
              <Download className="h-3 w-3" />
              <span>{t('exportJson')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(prev => !prev)}
              className="h-7 gap-1.5 text-[11px]"
            >
              <Upload className="h-3 w-3" />
              <span>{t('importJson')}</span>
            </Button>
          </div>

          {importOpen && (
            <div className="space-y-1.5">
              <textarea
                value={importText}
                onChange={e => setImportText(e.target.value)}
                placeholder={t('importPlaceholder')}
                rows={4}
                className="w-full rounded-md border border-border/70 bg-canvas p-2 font-mono text-[11px] text-foreground outline-none focus:border-brand"
              />
              <div className="flex justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setImportOpen(false)}
                >
                  {t('cancel')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleImport}
                >
                  {t('applyImport')}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
