import { useState } from 'react'
import { Layers, Palette, RotateCcw, Sliders, Type } from 'lucide-react'
import type { PluginApp, UIDensity } from '@app/plugin'
import { cn } from '@/shared/lib/utils'
import { getThemePack } from '../presets'
import { usePersonalizationStore } from '../store'
import { isValidHexColor } from '../types'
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
  const config = usePersonalizationStore(state => state.config)
  const [activeTab, setActiveTab] = useState<PanelTab>('appearance')
  const [hexDraft, setHexDraft] = useState(config.customAccentHex ?? '#6366f1')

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
            activeThemeMode={activeThemeMode}
            isDarkPreview={isDarkPreview}
            hexDraft={hexDraft}
            onModeChange={handleModeChange}
            onHexChange={handleHexChange}
          />
        )}

        {activeTab === 'typography' && <TypographyTab t={t} config={config} />}

        {activeTab === 'surface' && (
          <SurfaceTab
            t={t}
            app={app}
            config={config}
            uiDensity={uiDensity}
            canvasStyle={canvasStyle}
            squareCorners={squareCorners}
            onDensityChange={setUiDensity}
            onCanvasStyleChange={setCanvasStyle}
            onSquareCornersChange={setSquareCorners}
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
