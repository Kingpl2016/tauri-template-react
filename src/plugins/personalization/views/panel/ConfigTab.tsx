import { useRef, useState, type ChangeEvent } from 'react'
import { Check, Copy, Download, FileUp, Upload } from 'lucide-react'
import type { PluginApp, SavedLayoutPreset } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { usePersonalizationStore } from '../../store'
import { SettingRow, SettingsSection } from './primitives'

export function ConfigTab({
  t,
  app,
  layoutPresets,
  activePresetId,
}: {
  t: (key: string) => string
  app: PluginApp
  layoutPresets: readonly SavedLayoutPreset[]
  activePresetId: string
}) {
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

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

  const handleUploadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    handleImportText(text)
    event.target.value = ''
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title={t('layoutPresets')}
        description={t('layoutPresetsDesc')}
        bare
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {layoutPresets.map(preset => {
            const active = activePresetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => app.ui.layout.applyLayoutPreset(preset.id)}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors',
                  active
                    ? 'border-brand bg-brand-soft/50 font-medium text-brand'
                    : 'border-border/70 bg-card/65 text-foreground hover:bg-accent/45'
                )}
              >
                <span className="truncate">{preset.name}</span>
                {active && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-brand" />
                )}
              </button>
            )
          })}
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('portableConfig')}
        description={t('portableConfigDesc')}
      >
        <SettingRow label={t('portableConfig')} vertical>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleExportClipboard()}
              className="h-8 gap-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t('exportJson')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadJson}
              className="h-8 gap-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('downloadJson')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(prev => !prev)}
              className="h-8 gap-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('importJson')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 gap-1.5 text-xs"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>{t('uploadJson')}</span>
            </Button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={event => void handleUploadFile(event)}
            className="hidden"
          />

          {importOpen && (
            <div className="space-y-2 pt-2">
              <textarea
                value={importText}
                onChange={event => setImportText(event.target.value)}
                placeholder={t('importPlaceholder')}
                rows={4}
                className="w-full rounded-lg border border-border/70 bg-canvas p-2.5 font-mono text-xs text-foreground outline-none focus:border-brand"
              />
              <div className="flex justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setImportOpen(false)}
                >
                  {t('cancel')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-3 text-xs"
                  onClick={() => handleImportText(importText)}
                >
                  {t('applyImport')}
                </Button>
              </div>
            </div>
          )}
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
