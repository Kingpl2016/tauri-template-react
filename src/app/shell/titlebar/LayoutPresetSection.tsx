import { startTransition, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BUILTIN_LAYOUT_PRESETS } from '@/core/layout/layout-presets'
import type { SavedLayoutPreset } from '@/core/plugin-api'
import { useUIStore } from '@/core/store/ui-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/shared/lib/utils'

export function LayoutPresetSection({
  activeLayoutPresetId,
  customLayoutPresets,
}: {
  activeLayoutPresetId: string
  customLayoutPresets: readonly SavedLayoutPreset[]
}) {
  const { t } = useTranslation()
  const [savingPreset, setSavingPreset] = useState(false)
  const [presetName, setPresetName] = useState('')

  const handleSavePreset = () => {
    const trimmed = presetName.trim()
    if (!trimmed) return
    useUIStore.getState().saveCustomLayoutPreset(trimmed)
    setPresetName('')
    setSavingPreset(false)
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{t('layout.presets')}</span>
        <button
          type="button"
          onClick={() => setSavingPreset(prev => !prev)}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] text-brand hover:bg-brand-soft"
        >
          <Plus className="h-3 w-3" />
          <span>{t('layout.savePreset')}</span>
        </button>
      </div>

      {savingPreset && (
        <div className="flex items-center gap-1.5">
          <Input
            value={presetName}
            onChange={e => setPresetName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') handleSavePreset()
            }}
            placeholder={t('layout.presetNamePlaceholder')}
            className="h-7 text-xs"
          />
          <Button
            type="button"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={handleSavePreset}
          >
            {t('common.save')}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-1">
        {BUILTIN_LAYOUT_PRESETS.map(preset => {
          const active = activeLayoutPresetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                startTransition(() =>
                  useUIStore.getState().applyLayoutPreset(preset.id)
                )
              }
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

        {customLayoutPresets.map(preset => {
          const active = activeLayoutPresetId === preset.id
          return (
            <div
              key={preset.id}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]',
                active
                  ? 'border-brand/30 bg-brand-soft font-medium text-brand'
                  : 'border-border/70 text-muted-foreground'
              )}
            >
              <button
                type="button"
                onClick={() =>
                  startTransition(() =>
                    useUIStore.getState().applyLayoutPreset(preset.id)
                  )
                }
                className="hover:text-foreground"
              >
                {preset.name}
              </button>
              <button
                type="button"
                aria-label={`${t('common.delete')} ${preset.name}`}
                onClick={() =>
                  useUIStore.getState().deleteCustomLayoutPreset(preset.id)
                }
                className="opacity-60 hover:text-destructive hover:opacity-100"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
