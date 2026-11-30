import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SettingsRow, SettingsSection } from '../shared/SettingsComponents'

export function GeneralPane() {
  const { t } = useTranslation()
  const [exampleText, setExampleText] = useState('Example value')
  const [exampleToggle, setExampleToggle] = useState(true)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsSection title={t('preferences.general.exampleSettings')}>
        <SettingsRow
          label={t('preferences.general.exampleText')}
          description={t('preferences.general.exampleTextDescription')}
        >
          <Input
            value={exampleText}
            onChange={e => setExampleText(e.target.value)}
            placeholder={t('preferences.general.exampleTextPlaceholder')}
            className="h-8 w-52 text-xs"
          />
        </SettingsRow>

        <SettingsRow
          label={t('preferences.general.exampleToggle')}
          description={t('preferences.general.exampleToggleDescription')}
        >
          <div className="flex items-center gap-2">
            <Label
              htmlFor="example-toggle"
              className="text-xs text-muted-foreground"
            >
              {exampleToggle ? t('common.enabled') : t('common.disabled')}
            </Label>
            <Switch
              id="example-toggle"
              checked={exampleToggle}
              onCheckedChange={setExampleToggle}
            />
          </div>
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
