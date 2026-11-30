import { useRef, useState, type ChangeEvent } from 'react'
import { Copy, Download, FileUp, Upload } from 'lucide-react'
import type { PluginApp, SavedLayoutPreset } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { usePersonalizationStore } from '../../store'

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
  )
}
