import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_PREFERENCES,
  usePreferences,
  useSavePreferences,
} from '@/core/services/preferences'
import { setNotificationsEnabled } from '@/core/tauri/notifications'
import { checkForAppUpdates } from '@/core/tauri/updater'
import { SettingsRow, SettingsSection } from '../shared/SettingsComponents'

export function GeneralPane() {
  const { t } = useTranslation()
  const { data: preferences } = usePreferences()
  const savePreferences = useSavePreferences()
  const [checkingUpdate, setCheckingUpdate] = useState(false)

  const current = { ...DEFAULT_PREFERENCES, ...preferences }

  const patchPreference = <K extends keyof typeof DEFAULT_PREFERENCES>(
    key: K,
    value: (typeof DEFAULT_PREFERENCES)[K]
  ) => {
    savePreferences.mutate({ ...current, [key]: value })
  }

  const handleToggleNotifications = (enabled: boolean) => {
    setNotificationsEnabled(enabled)
    patchPreference('notificationsEnabled', enabled)
  }

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true)
    try {
      await checkForAppUpdates({ silentIfUpToDate: false })
    } finally {
      setCheckingUpdate(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsSection title={t('preferences.general.startupSection')}>
        <SettingsRow
          label={t('preferences.general.restoreLayout')}
          description={t('preferences.general.restoreLayoutDescription')}
        >
          <div className="flex items-center gap-2">
            <Label
              htmlFor="restore-layout-toggle"
              className="text-xs text-muted-foreground"
            >
              {current.restoreLayout
                ? t('common.enabled')
                : t('common.disabled')}
            </Label>
            <Switch
              id="restore-layout-toggle"
              checked={current.restoreLayout}
              disabled={savePreferences.isPending}
              onCheckedChange={checked =>
                patchPreference('restoreLayout', checked)
              }
            />
          </div>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title={t('preferences.general.notificationsSection')}>
        <SettingsRow
          label={t('preferences.general.notificationsEnabled')}
          description={t('preferences.general.notificationsEnabledDescription')}
        >
          <div className="flex items-center gap-2">
            <Label
              htmlFor="notifications-toggle"
              className="text-xs text-muted-foreground"
            >
              {current.notificationsEnabled
                ? t('common.enabled')
                : t('common.disabled')}
            </Label>
            <Switch
              id="notifications-toggle"
              checked={current.notificationsEnabled}
              disabled={savePreferences.isPending}
              onCheckedChange={handleToggleNotifications}
            />
          </div>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        title={t('preferences.general.updatesSection')}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdates()}
          >
            <RefreshCw
              className={checkingUpdate ? 'h-3 w-3 animate-spin' : 'h-3 w-3'}
            />
            {checkingUpdate
              ? t('preferences.general.checking')
              : t('preferences.general.checkNow')}
          </Button>
        }
      >
        <SettingsRow
          label={t('preferences.general.autoCheckUpdates')}
          description={t('preferences.general.autoCheckUpdatesDescription')}
        >
          <div className="flex items-center gap-2">
            <Label
              htmlFor="auto-updates-toggle"
              className="text-xs text-muted-foreground"
            >
              {current.autoCheckUpdates
                ? t('common.enabled')
                : t('common.disabled')}
            </Label>
            <Switch
              id="auto-updates-toggle"
              checked={current.autoCheckUpdates}
              disabled={savePreferences.isPending}
              onCheckedChange={checked =>
                patchPreference('autoCheckUpdates', checked)
              }
            />
          </div>
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
