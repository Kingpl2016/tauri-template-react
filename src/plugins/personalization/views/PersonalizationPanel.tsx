import { useEffect, useRef, useState } from 'react'
import {
  Image,
  Layers,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Type,
} from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { SidebarNav, type SidebarNavItem } from '@/shared/components/SidebarNav'
import { getThemePack } from '../presets'
import { usePersonalizationStore } from '../store'
import { isValidHexColor, type PersonalizationConfig } from '../types'
import { AppearanceTab } from './panel/AppearanceTab'
import { BackgroundTab } from './panel/BackgroundTab'
import { ConfigTab } from './panel/ConfigTab'
import { MotionTab } from './panel/MotionTab'
import { PreviewPane } from './panel/PreviewPane'
import { SurfaceTab } from './panel/SurfaceTab'
import { TypographyTab } from './panel/TypographyTab'

interface PersonalizationPanelProps {
  app: PluginApp
}

type PanelTab =
  'appearance' | 'typography' | 'surface' | 'background' | 'motion' | 'config'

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
  const themePackName = isZh ? activePack.nameZh : activePack.name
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

  const navItems: readonly SidebarNavItem<PanelTab>[] = [
    { id: 'appearance', label: t('tabs.appearance'), icon: Palette },
    { id: 'typography', label: t('tabs.typography'), icon: Type },
    { id: 'surface', label: t('tabs.surface'), icon: Layers },
    { id: 'background', label: t('tabs.background'), icon: Image },
    { id: 'motion', label: t('tabs.motion'), icon: Sparkles },
    { id: 'config', label: t('tabs.config'), icon: Sliders },
  ]

  return (
    <div className="@container flex h-full min-h-0 overflow-hidden bg-canvas text-xs">
      <SidebarNav
        ariaLabel={t('title')}
        header={
          <div className="flex items-center gap-2 px-1.5 py-1">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-foreground">
                {t('title')}
              </div>
              <div className="truncate text-[10px] text-muted-foreground">
                {themePackName}
              </div>
            </div>
          </div>
        }
        items={navItems}
        value={activeTab}
        onChange={setActiveTab}
        footer={
          <button
            type="button"
            onClick={handleReset}
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('resetDefaults')}</span>
          </button>
        }
      />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="mx-auto max-w-xl">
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

          {activeTab === 'background' && (
            <BackgroundTab
              t={t}
              isZh={isZh}
              app={app}
              config={config}
              onSchedulePatch={scheduleConfigPatch}
            />
          )}

          {activeTab === 'motion' && <MotionTab t={t} config={config} />}

          {activeTab === 'config' && (
            <ConfigTab
              t={t}
              app={app}
              layoutPresets={layoutPresets}
              activePresetId={activePresetId}
            />
          )}
        </div>
      </main>

      <PreviewPane t={t} config={config} themePackName={themePackName} />
    </div>
  )
}
