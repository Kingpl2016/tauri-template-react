import { useTranslation } from 'react-i18next'
import { locale } from '@tauri-apps/plugin-os'
import { Check, Layers, Maximize2, Monitor, Moon, Sun } from 'lucide-react'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import { useTheme } from '@/core/hooks/use-theme'
import {
  useUIStore,
  type AccentColor,
  type CanvasStyle,
  type UIDensity,
} from '@/core/store/ui-store'
import { SettingsRow, SettingsSection } from '../shared/SettingsComponents'
import {
  DEFAULT_PREFERENCES,
  usePreferences,
  useSavePreferences,
} from '@/core/services/preferences'
import { availableLanguages, languageDisplayNames } from '@/core/i18n'
import { logger } from '@/core/tauri/logger'

const ACCENT_PRESETS: readonly {
  value: AccentColor
  swatchClass: string
}[] = [
  { value: 'indigo', swatchClass: 'bg-indigo-500' },
  { value: 'emerald', swatchClass: 'bg-emerald-500' },
  { value: 'violet', swatchClass: 'bg-violet-500' },
  { value: 'amber', swatchClass: 'bg-amber-500' },
  { value: 'rose', swatchClass: 'bg-rose-500' },
  { value: 'slate', swatchClass: 'bg-slate-500' },
] as const

export function AppearancePane() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const accentColor = useUIStore(state => state.accentColor)
  const uiDensity = useUIStore(state => state.uiDensity)
  const squareCornersPreference = useUIStore(
    state => state.squareCornersPreference
  )
  const { data: preferences } = usePreferences()
  const savePreferences = useSavePreferences()

  const current = { ...DEFAULT_PREFERENCES, ...preferences }

  const handleThemeChange = (value: 'light' | 'dark' | 'system') => {
    setTheme(value)
    savePreferences.mutate({ ...current, theme: value })
  }

  const handleAccentChange = (value: AccentColor) => {
    useUIStore.getState().setAccentColor(value)
    savePreferences.mutate({ ...current, accentColor: value })
  }

  const handleCanvasStyleChange = (value: CanvasStyle) => {
    useUIStore.getState().setCanvasStyle(value)
    savePreferences.mutate({ ...current, canvasStyle: value })
  }

  const handleDensityChange = (value: UIDensity) => {
    useUIStore.getState().setUiDensity(value)
    savePreferences.mutate({ ...current, uiDensity: value })
  }

  const handleSquareCornersChange = (enabled: boolean) => {
    useUIStore.getState().setSquareCornersPreference(enabled)
    savePreferences.mutate({ ...current, squareCorners: enabled })
  }

  const handleLanguageChange = async (value: string) => {
    const language = value === 'system' ? null : value

    try {
      if (language) {
        await i18n.changeLanguage(language)
      } else {
        const systemLocale = await locale()
        const langCode = systemLocale?.split('-')[0]?.toLowerCase() ?? 'en'
        const targetLang = availableLanguages.includes(langCode)
          ? langCode
          : 'en'
        await i18n.changeLanguage(targetLang)
      }
    } catch (error) {
      logger.error('Failed to change language', { error })
      toast.error(t('toast.error.generic'))
      return
    }

    savePreferences.mutate({ ...current, language })
  }

  const currentLanguageValue = preferences?.language ?? 'system'

  const themeOptions: {
    value: 'light' | 'dark' | 'system'
    label: string
    icon: typeof Sun
  }[] = [
    {
      value: 'light',
      label: t('preferences.appearance.theme.light'),
      icon: Sun,
    },
    {
      value: 'dark',
      label: t('preferences.appearance.theme.dark'),
      icon: Moon,
    },
    {
      value: 'system',
      label: t('preferences.appearance.theme.system'),
      icon: Monitor,
    },
  ]

  const canvasOptions: {
    value: CanvasStyle
    label: string
    icon: typeof Layers
  }[] = [
    {
      value: 'floating',
      label: t('preferences.appearance.canvasStyle.floating'),
      icon: Layers,
    },
    {
      value: 'flush',
      label: t('preferences.appearance.canvasStyle.flush'),
      icon: Maximize2,
    },
  ]

  const densityOptions: { value: UIDensity; label: string }[] = [
    { value: 'compact', label: t('preferences.appearance.density.compact') },
    { value: 'default', label: t('preferences.appearance.density.default') },
    {
      value: 'comfortable',
      label: t('preferences.appearance.density.comfortable'),
    },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsSection title={t('preferences.appearance.theme')}>
        <SettingsRow
          label={t('preferences.appearance.colorTheme')}
          description={t('preferences.appearance.colorThemeDescription')}
        >
          <div
            role="radiogroup"
            aria-label={t('preferences.appearance.colorTheme')}
            className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5"
          >
            {themeOptions.map(opt => {
              const Icon = opt.icon
              const active = theme === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={savePreferences.isPending}
                  onClick={() => handleThemeChange(opt.value)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all',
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
        </SettingsRow>

        <SettingsRow
          label={t('preferences.appearance.accentColor')}
          description={t('preferences.appearance.accentColorDescription')}
        >
          <div
            role="radiogroup"
            aria-label={t('preferences.appearance.accentColor')}
            className="flex items-center gap-2"
          >
            {ACCENT_PRESETS.map(preset => {
              const active = accentColor === preset.value
              const label = t(`preferences.appearance.accent.${preset.value}`)
              return (
                <button
                  key={preset.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={label}
                  title={label}
                  onClick={() => handleAccentChange(preset.value)}
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110',
                    preset.swatchClass,
                    active &&
                      'ring-2 ring-foreground/80 ring-offset-2 ring-offset-canvas'
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              )
            })}
          </div>
        </SettingsRow>

        <SettingsRow
          label={t('preferences.appearance.language')}
          description={t('preferences.appearance.languageDescription')}
        >
          <Select
            value={currentLanguageValue}
            onValueChange={handleLanguageChange}
            disabled={savePreferences.isPending}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">
                {t('preferences.appearance.language.system')}
              </SelectItem>
              {availableLanguages.map(lang => (
                <SelectItem key={lang} value={lang}>
                  {languageDisplayNames[lang] ?? lang}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title={t('preferences.appearance.layout')}>
        <SettingsRow
          label={t('preferences.appearance.canvasStyle')}
          description={t('preferences.appearance.canvasStyleDescription')}
        >
          <div
            role="radiogroup"
            aria-label={t('preferences.appearance.canvasStyle')}
            className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5"
          >
            {canvasOptions.map(opt => {
              const Icon = opt.icon
              const active = canvasStyle === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleCanvasStyleChange(opt.value)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all',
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
        </SettingsRow>

        <SettingsRow
          label={t('preferences.appearance.density')}
          description={t('preferences.appearance.densityDescription')}
        >
          <div
            role="radiogroup"
            aria-label={t('preferences.appearance.density')}
            className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5"
          >
            {densityOptions.map(opt => {
              const active = uiDensity === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleDensityChange(opt.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs transition-all',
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
        </SettingsRow>

        <SettingsRow
          label={t('preferences.appearance.squareCorners')}
          description={t('preferences.appearance.squareCornersDescription')}
        >
          <Switch
            checked={squareCornersPreference}
            disabled={savePreferences.isPending}
            onCheckedChange={handleSquareCornersChange}
          />
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
