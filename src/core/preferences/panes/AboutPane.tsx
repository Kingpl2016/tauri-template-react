import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshCw, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePluginStore } from '@/core/plugin-runtime'
import { checkForAppUpdates } from '@/core/tauri/updater'
import { SettingsRow, SettingsSection } from '../shared/SettingsComponents'

export function AboutPane() {
  const { t } = useTranslation()
  const appPaths = usePluginStore(state => state.appPaths)
  const [checking, setChecking] = useState(false)

  const handleCheckUpdates = async () => {
    setChecking(true)
    try {
      await checkForAppUpdates({ silentIfUpToDate: false })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft text-brand shadow-2xs">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                {t('app.name')}
              </span>
              <Badge variant="outline" className="h-5 font-mono text-[10px]">
                v{__APP_VERSION__}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('preferences.about.tagline')}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1.5 text-xs"
          disabled={checking}
          onClick={() => void handleCheckUpdates()}
        >
          <RefreshCw
            className={checking ? 'h-3 w-3 animate-spin' : 'h-3 w-3'}
          />
          {checking
            ? t('preferences.general.checking')
            : t('preferences.general.checkNow')}
        </Button>
      </div>

      <SettingsSection title={t('preferences.about')}>
        <SettingsRow label={t('preferences.about.version')}>
          <span className="font-mono text-xs text-foreground">
            v{__APP_VERSION__}
          </span>
        </SettingsRow>
        <SettingsRow label={t('preferences.about.runtimeMode')}>
          <Badge variant="secondary" className="text-[11px]">
            {appPaths?.is_portable
              ? t('preferences.plugins.portableMode')
              : t('preferences.plugins.systemMode')}
          </Badge>
        </SettingsRow>
        <SettingsRow label={t('preferences.about.stack')}>
          <span className="font-mono text-[11px] text-muted-foreground">
            Tauri v2 · React 19 · Zustand · Tailwind v4
          </span>
        </SettingsRow>
        <SettingsRow label={t('preferences.about.license')}>
          <span className="font-mono text-[11px] text-muted-foreground">
            MIT
          </span>
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
