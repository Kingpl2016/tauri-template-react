import { useRef, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  FileUp,
  Layers,
  Minus,
  Monitor,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react'
import type { PluginApp, UIDensity } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import {
  getThemePack,
  MONO_FONT_STACKS,
  QUICK_ACCENT_SWATCHES,
  THEME_PACKS,
  UI_FONT_STACKS,
} from '../presets'
import { usePersonalizationStore } from '../store'
import {
  isValidHexColor,
  type BorderContrast,
  type FontFamilyPreset,
  type MonoFontPreset,
  type ShadowLevel,
  type SurfaceStyle,
  type ThemePackDefinition,
} from '../types'

interface PersonalizationPanelProps {
  app: PluginApp
}

type PanelTab = 'appearance' | 'typography' | 'surface' | 'config'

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

function ThemeSkeletonPreview({
  pack,
  isDarkPreview,
}: {
  pack: ThemePackDefinition
  isDarkPreview: boolean
}) {
  const tokens = isDarkPreview ? pack.dark : pack.light
  const shellBg =
    tokens.shell ??
    pack.previewSwatches[1] ??
    (isDarkPreview ? '#18181b' : '#f4f4f5')
  const canvasBg =
    tokens.canvas ??
    pack.previewSwatches[2] ??
    (isDarkPreview ? '#1f2026' : '#ffffff')
  const cardBg = tokens.card ?? (isDarkPreview ? '#27272f' : '#f8fafc')
  const brandColor = tokens.brand ?? pack.previewSwatches[0] ?? '#6366f1'
  const lineBg =
    tokens.border ??
    (isDarkPreview ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)')

  return (
    <div
      className="flex h-11 w-full overflow-hidden rounded-md border border-foreground/10"
      style={{ backgroundColor: canvasBg }}
    >
      <div
        className="flex w-4 shrink-0 flex-col items-center gap-1 border-r py-1.5"
        style={{ backgroundColor: shellBg, borderColor: lineBg }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: brandColor }}
        />
        <span
          className="h-1 w-2 rounded-full opacity-50"
          style={{ backgroundColor: lineBg }}
        />
      </div>
      <div className="flex flex-1 flex-col justify-between p-1.5">
        <div className="flex items-center justify-between gap-1">
          <span
            className="h-1.5 w-7 rounded-full"
            style={{ backgroundColor: brandColor }}
          />
          <span
            className="h-1.5 w-3 rounded-full"
            style={{ backgroundColor: lineBg }}
          />
        </div>
        <div
          className="h-4 w-full rounded-[3px] border"
          style={{ backgroundColor: cardBg, borderColor: lineBg }}
        />
      </div>
    </div>
  )
}

function LivePreviewCard({
  t,
  themePackName,
}: {
  t: (key: string) => string
  themePackName: string
}) {
  return (
    <div
      data-testid="personalization-live-preview"
      className="overflow-hidden rounded-xl border border-border/80 bg-shell/70 p-2 shadow-xs"
    >
      <div className="flex items-center justify-between px-1 pb-1.5 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1 font-medium">
          <Sparkles className="h-3 w-3 text-brand" />
          <span>{t('previewTitle')}</span>
        </span>
        <span className="rounded-full bg-brand-soft px-1.5 py-0.5 font-medium text-brand">
          {themePackName}
        </span>
      </div>
      <div className="rounded-lg border border-border/70 bg-card p-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-foreground">
            {t('previewHeading')}
          </span>
          <span className="shrink-0 rounded-md bg-brand px-2 py-0.5 text-[10px] font-medium text-brand-foreground">
            {t('previewAction')}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
          {t('previewBody')}
        </p>
      </div>
    </div>
  )
}

function SegmentedOptionRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (next: T) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-muted-foreground">
        {label}
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-1 rounded-lg border border-border/70 bg-muted/45 p-0.5"
        style={{
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map(opt => {
          const active = value === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'truncate rounded-md px-1.5 py-1 text-[11px] transition-colors',
                active
                  ? 'bg-canvas font-medium text-brand shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function PersonalizationPanel({ app }: PersonalizationPanelProps) {
  const config = usePersonalizationStore(state => state.config)
  const [activeTab, setActiveTab] = useState<PanelTab>('appearance')
  const [hexDraft, setHexDraft] = useState(config.customAccentHex ?? '#6366f1')
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const layoutState = app.ui.layout.getState()
  const [activeThemeMode, setActiveThemeMode] = useState<
    'light' | 'dark' | 'system'
  >(() => layoutState.theme)
  const [uiDensity, setUiDensity] = useState<UIDensity>(
    () => layoutState.uiDensity
  )
  const [canvasStyle, setCanvasStyle] = useState<'floating' | 'flush'>(
    () => layoutState.canvasStyle
  )
  const [squareCorners, setSquareCorners] = useState<boolean>(
    () => layoutState.squareCorners
  )

  const isZh = app.i18n.getLanguage().startsWith('zh')
  const t = (key: string) => app.i18n.t(key)
  const layoutPresets = app.ui.layout.listLayoutPresets()
  const activePresetId = layoutState.activeLayoutPresetId
  const activePack = getThemePack(config.themePack)
  const isDarkPreview =
    activeThemeMode === 'dark' ||
    (activeThemeMode === 'system' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'))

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

  const handleExportClipboard = async () => {
    const json = usePersonalizationStore.getState().exportJson()
    try {
      await navigator.clipboard.writeText(json)
      app.toast(t('exportedToast'), 'success')
    } catch {
      setImportText(json)
      setImportOpen(true)
    }
  }

  const handleDownloadJson = () => {
    const json = usePersonalizationStore.getState().exportJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'personalization.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleImportText = (raw: string) => {
    const result = usePersonalizationStore.getState().importJson(raw)
    if (result.ok) {
      app.toast(t('importedToast'), 'success')
      setImportOpen(false)
      setImportText('')
    } else {
      app.toast(t('importErrorToast'), 'error')
    }
  }

  const handleUploadFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    handleImportText(text)
    event.target.value = ''
  }

  const handleReset = () => {
    usePersonalizationStore.getState().resetConfig()
    setHexDraft('#6366f1')
    app.toast(t('resetToast'), 'info')
  }

  const accentLuminance = config.customAccentHex
    ? getRelativeLuminance(config.customAccentHex)
    : null
  const isLowContrastAccent =
    accentLuminance !== null &&
    (isDarkPreview ? accentLuminance < 0.08 : accentLuminance > 0.72)

  const tabs: readonly { id: PanelTab; label: string; icon: typeof Palette }[] =
    [
      { id: 'appearance', label: t('tabs.appearance'), icon: Palette },
      { id: 'typography', label: t('tabs.typography'), icon: Type },
      { id: 'surface', label: t('tabs.surface'), icon: Layers },
      { id: 'config', label: t('tabs.config'), icon: Sliders },
    ]

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas/40 text-xs">
      {/* Sticky Header + Live Preview + Segmented Tabs */}
      <div className="shrink-0 space-y-2.5 border-b border-border/60 p-3 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate font-semibold text-foreground">
                {t('title')}
              </div>
              <div className="truncate text-[10px] text-muted-foreground">
                {t('subtitle')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            title={t('resetDefaults')}
            aria-label={t('resetDefaults')}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <LivePreviewCard
          t={t}
          themePackName={isZh ? activePack.nameZh : activePack.name}
        />

        <div
          role="tablist"
          aria-label={t('title')}
          className="grid grid-cols-4 gap-1 rounded-lg border border-border/70 bg-muted/50 p-0.5"
        >
          {tabs.map(tab => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-md py-1 text-[11px] transition-colors',
                  active
                    ? 'bg-canvas font-medium text-brand shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3">
        {activeTab === 'appearance' && (
          <>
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
                        {active && (
                          <Check className="h-3 w-3 shrink-0 text-brand" />
                        )}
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
                      {isLowContrastAccent
                        ? t('contrastLow')
                        : t('contrastHigh')}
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
          </>
        )}

        {activeTab === 'typography' && (
          <>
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
                    <span className="w-9 text-center font-mono tabular-nums text-foreground">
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
                  <span className="text-muted-foreground">
                    {t('lineHeight')}
                  </span>
                  <span className="font-mono tabular-nums text-foreground">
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
                const theme = &apos;{config.themePack}&apos;; //{' '}
                {config.fontSizePx}px
              </code>
            </section>
          </>
        )}

        {activeTab === 'surface' && (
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
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ surfaceStyle })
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
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ shadowLevel })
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
                  usePersonalizationStore
                    .getState()
                    .updateConfig({ borderContrast })
                }
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">
                    {t('borderRadius')}
                  </span>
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
                    usePersonalizationStore.getState().updateConfig({
                      borderRadiusPx: Number(e.target.value),
                    })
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
                  setUiDensity(density)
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
                  setCanvasStyle(style)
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
                    setSquareCorners(checked)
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
        )}

        {activeTab === 'config' && (
          <>
            <section className="space-y-1.5">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t('layoutPresets')}
              </div>
              <div className="flex flex-wrap gap-1.5">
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

            <section className="space-y-2 border-t border-border/60 pt-3">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t('portableConfig')}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExportClipboard()}
                  className="h-7 gap-1.5 text-[11px]"
                >
                  <Copy className="h-3 w-3" />
                  <span>{t('exportJson')}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadJson}
                  className="h-7 gap-1.5 text-[11px]"
                >
                  <Download className="h-3 w-3" />
                  <span>{t('downloadJson')}</span>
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-7 gap-1.5 text-[11px]"
                >
                  <FileUp className="h-3 w-3" />
                  <span>{t('uploadJson')}</span>
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={e => void handleUploadFile(e)}
                className="hidden"
              />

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
                      onClick={() => handleImportText(importText)}
                    >
                      {t('applyImport')}
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
