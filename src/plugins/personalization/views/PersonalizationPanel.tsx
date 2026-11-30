import { useEffect, useRef, useState } from 'react'
import { Layers, Palette, RotateCcw, Sliders, Type } from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { cn } from '@/shared/lib/utils'
import { getThemePack } from '../presets'
import { usePersonalizationStore } from '../store'
import { isValidHexColor, type PersonalizationConfig } from '../types'
import { AppearanceTab } from './panel/AppearanceTab'
import { ConfigTab } from './panel/ConfigTab'
import { SurfaceTab } from './panel/SurfaceTab'
import { LivePreviewCard } from './panel/ThemePreviewWidgets'
import { TypographyTab } from './panel/TypographyTab'

interface PersonalizationPanelProps {
  app: PluginApp
}

type PanelTab = 'appearance' | 'typography' | 'surface' | 'config'

export function PersonalizationPanel({ app }: PersonalizationPanelProps) {
  const { t, i18n } = usePluginTranslation('personalization')
  const config = usePersonalizationStore(state => state.config)
  const [activeTab, setActiveTab] = useState<PanelTab>('appearance')
  const [hexDraft, setHexDraft] = useState(config.customAccentHex ?? '#6366f1')
  const [prevCustomHex, setPrevCustomHex] = useState(config.customAccentHex)
  const [layoutState, setLayoutState] = useState(() => app.ui.layout.getState())
  const rafPatchRef = useRef<{
    id: number | null
    patch: Partial<PersonalizationConfig>
  }>({ id: null, patch: {} })

  if (prevCustomHex !== config.customAccentHex) {
    setPrevCustomHex(config.customAccentHex)
    setHexDraft(config.customAccentHex ?? '#6366f1')
  }

  useEffect(() => {
    return app.ui.layout.subscribe?.(() => {
      setLayoutState(app.ui.layout.getState())
    })
  }, [app])

  useEffect(() => {
    const rafState = rafPatchRef.current
    return () => {
      if (rafState.id !== null) {
        window.cancelAnimationFrame(rafState.id)
      }
    }
  }, [])

  const scheduleConfigPatch = (patch: Partial<PersonalizationConfig>) => {
    rafPatchRef.current.patch = { ...rafPatchRef.current.patch, ...patch }
    if (rafPatchRef.current.id !== null) return
    rafPatchRef.current.id = window.requestAnimationFrame(() => {
      const pending = rafPatchRef.current.patch
      rafPatchRef.current.patch = {}
      rafPatchRef.current.id = null
      usePersonalizationStore.getState().updateConfig(pending)
    })
  }

  const isZh = i18n.language.startsWith('zh')
  const layoutPresets = app.ui.layout.listLayoutPresets()
  const activePresetId = layoutState.activeLayoutPresetId
  const activePack = getThemePack(config.themePack)
  const isDarkPreview =
    layoutState.theme === 'dark' ||
    (layoutState.theme === 'system' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'))

  const handleModeChange = (mode: 'light' | 'dark' | 'system') => {
    app.ui.layout.setTheme(mode)
  }

  const handleHexChange = (value: string) => {
    setHexDraft(value)
    if (isValidHexColor(value)) {
      scheduleConfigPatch({ customAccentHex: value })
    }
  }

  const handleReset = () => {
    usePersonalizationStore.getState().resetConfig()
    setHexDraft('#6366f1')
    app.toast(t('resetToast'), 'info')
  }

  const tabs: readonly { id: PanelTab; label: string; icon: typeof Palette }[] =
    [
      { id: 'appearance', label: t('tabs.appearance'), icon: Palette },
      { id: 'typography', label: t('tabs.typography'), icon: Type },
      { id: 'surface', label: t('tabs.surface'), icon: Layers },
      { id: 'config', label: t('tabs.config'), icon: Sliders },
    ]

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas/40 text-xs">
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

      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3">
        {activeTab === 'appearance' && (
          <AppearanceTab
            t={t}
            isZh={isZh}
            config={config}
            activeThemeMode={layoutState.theme}
            isDarkPreview={isDarkPreview}
            hexDraft={hexDraft}
            onModeChange={handleModeChange}
            onHexChange={handleHexChange}
          />
        )}

        {activeTab === 'typography' && (
          <TypographyTab
            t={t}
            config={config}
            onSchedulePatch={scheduleConfigPatch}
          />
        )}

        {activeTab === 'surface' && (
          <SurfaceTab
            t={t}
            app={app}
            config={config}
            uiDensity={layoutState.uiDensity}
            canvasStyle={layoutState.canvasStyle}
            squareCorners={layoutState.squareCorners}
            onDensityChange={density => app.ui.layout.setUiDensity(density)}
            onCanvasStyleChange={style => app.ui.layout.setCanvasStyle(style)}
            onSquareCornersChange={checked =>
              app.ui.layout.setSquareCorners(checked)
            }
            onSchedulePatch={scheduleConfigPatch}
          />
        )}

        {activeTab === 'config' && (
          <ConfigTab
            t={t}
            app={app}
            layoutPresets={layoutPresets}
            activePresetId={activePresetId}
          />
        )}
      </div>
    </div>
  )
}
