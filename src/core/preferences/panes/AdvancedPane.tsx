import { useTranslation } from 'react-i18next'
import { FolderOpen, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_PREFERENCES,
  usePreferences,
  useSavePreferences,
} from '@/core/services/preferences'
import {
  useUIStore,
  type AccentColor,
  type CanvasStyle,
  type UIDensity,
} from '@/core/store/ui-store'
import { useTheme } from '@/core/hooks/use-theme'
import { logger, type LogLevel } from '@/core/tauri/logger'
import { commands } from '@/core/tauri/tauri-bindings'
import { SettingsRow, SettingsSection } from '../shared/SettingsComponents'

export function AdvancedPane() {
  const { t, i18n } = useTranslation()
  const { setTheme } = useTheme()
  const developerMode = useUIStore(state => state.developerMode)
  const { data: preferences } = usePreferences()
  const savePreferences = useSavePreferences()

  const current = { ...DEFAULT_PREFERENCES, ...preferences }

  const handleLogLevelChange = (level: string) => {
    logger.setLevel(level as LogLevel)
    savePreferences.mutate({ ...current, logLevel: level })
  }

  const handleDeveloperModeChange = (enabled: boolean) => {
    useUIStore.getState().setDeveloperMode(enabled)
    savePreferences.mutate({ ...current, developerMode: enabled })
  }

  const handleResetPanelLayout = () => {
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.includes('main-window-layout')) {
          window.localStorage.removeItem(key)
        }
      }
    } catch {
      // Ignore storage failures
    }
    useUIStore.getState().setLeftSidebarVisible(true)
    useUIStore.getState().setRightSidebarVisible(false)
    toast.success(t('preferences.advanced.resetLayoutDone'))
  }

  const handleResetAllPreferences = async () => {
    setTheme(DEFAULT_PREFERENCES.theme as 'system')
    const ui = useUIStore.getState()
    ui.setCanvasStyle(DEFAULT_PREFERENCES.canvasStyle as CanvasStyle)
    ui.setAccentColor(DEFAULT_PREFERENCES.accentColor as AccentColor)
    ui.setUiDensity(DEFAULT_PREFERENCES.uiDensity as UIDensity)
    ui.setSquareCornersPreference(DEFAULT_PREFERENCES.squareCorners)
    ui.setDeveloperMode(DEFAULT_PREFERENCES.developerMode)
    logger.setLevel(DEFAULT_PREFERENCES.logLevel as LogLevel)
    await i18n.changeLanguage('en')
    savePreferences.mutate({ ...DEFAULT_PREFERENCES })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsSection title={t('preferences.advanced.diagnosticsSection')}>
        <SettingsRow
          label={t('preferences.advanced.logLevel')}
          description={t('preferences.advanced.logLevelDescription')}
        >
          <Select
            value={current.logLevel}
            onValueChange={handleLogLevelChange}
            disabled={savePreferences.isPending}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="error">
                {t('preferences.advanced.logLevel.error')}
              </SelectItem>
              <SelectItem value="warn">
                {t('preferences.advanced.logLevel.warn')}
              </SelectItem>
              <SelectItem value="info">
                {t('preferences.advanced.logLevel.info')}
              </SelectItem>
              <SelectItem value="debug">
                {t('preferences.advanced.logLevel.debug')}
              </SelectItem>
            </SelectContent>
          </Select>
        </SettingsRow>

        <SettingsRow
          label={t('preferences.advanced.developerMode')}
          description={t('preferences.advanced.developerModeDescription')}
        >
          <Switch
            checked={developerMode}
            disabled={savePreferences.isPending}
            onCheckedChange={handleDeveloperModeChange}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title={t('preferences.advanced.directoriesSection')}>
        <div className="flex flex-wrap gap-2 p-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => void commands.openConfigDir()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {t('preferences.advanced.openConfig')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => void commands.openPluginsDir()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {t('preferences.advanced.openPlugins')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => void commands.openSkillsDir()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {t('preferences.advanced.openSkills')}
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection title={t('preferences.advanced.resetSection')}>
        <SettingsRow
          label={t('preferences.advanced.resetLayout')}
          description={t('preferences.advanced.resetLayoutDescription')}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={handleResetPanelLayout}
          >
            <RotateCcw className="h-3 w-3" />
            {t('common.reset')}
          </Button>
        </SettingsRow>

        <SettingsRow
          label={t('preferences.advanced.resetPrefs')}
          description={t('preferences.advanced.resetPrefsDescription')}
        >
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-7 text-xs"
              >
                {t('common.reset')}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t('preferences.advanced.resetConfirmTitle')}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t('preferences.advanced.resetConfirmDesc')}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => void handleResetAllPreferences()}
                >
                  {t('preferences.advanced.resetConfirmAction')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
