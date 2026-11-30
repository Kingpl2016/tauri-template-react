import { useState } from 'react'
import {
  Brain,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import { formatContextWindow, makeModelRef } from '../../services/model-catalog'
import { useAiStore } from '../../store'
import type {
  AiModelCapabilities,
  AiModelEntry,
  AiModelRef,
  AiProviderConfig,
} from '../../types'

type ModelCapFilter = 'all' | 'reasoning' | 'vision' | 'tools'

export interface FetchedModelsPreview {
  providerId: string
  models: AiModelEntry[]
  selectedIds: Record<string, boolean>
}

const CAPABILITY_CONTROLS: readonly {
  key: keyof AiModelCapabilities
  labelKey: string
  icon: typeof Brain
  activeClass: string
  iconClass: string
}[] = [
  {
    key: 'reasoning',
    labelKey: 'models.cap.reasoning',
    icon: Brain,
    activeClass: 'border-brand/50 bg-brand-soft text-brand',
    iconClass: 'h-3 w-3',
  },
  {
    key: 'vision',
    labelKey: 'models.cap.vision',
    icon: Eye,
    activeClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500',
    iconClass: 'h-3 w-3',
  },
  {
    key: 'tools',
    labelKey: 'models.cap.tools',
    icon: Wrench,
    activeClass: 'border-border bg-muted text-foreground',
    iconClass: 'h-2.5 w-2.5',
  },
] as const

export function ProviderModelsSection({
  provider,
  defaultChatModelRef,
  syncingModels,
  fetchedPreview,
  onSyncModels,
  onChangeFetchedPreview,
  onConfirmFetchedImport,
}: {
  provider: AiProviderConfig
  defaultChatModelRef: AiModelRef
  syncingModels: boolean
  fetchedPreview: FetchedModelsPreview | null
  onSyncModels: (provider: AiProviderConfig) => Promise<void>
  onChangeFetchedPreview: (
    updater: (prev: FetchedModelsPreview | null) => FetchedModelsPreview | null
  ) => void
  onConfirmFetchedImport: () => Promise<void>
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [modelQuery, setModelQuery] = useState('')
  const [modelCapFilter, setModelCapFilter] = useState<ModelCapFilter>('all')
  const [newModelId, setNewModelId] = useState('')

  const filteredModels = provider.models.filter(m => {
    if (modelCapFilter !== 'all' && !m.capabilities[modelCapFilter]) {
      return false
    }
    if (!modelQuery.trim()) return true
    const q = modelQuery.trim().toLowerCase()
    return (
      m.id.toLowerCase().includes(q) ||
      (m.group?.toLowerCase().includes(q) ?? false)
    )
  })

  const handleAddCustomModel = async () => {
    if (!newModelId.trim()) return
    await useAiStore.getState().addCustomModel(provider.id, newModelId.trim())
    setNewModelId('')
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {t('settings.providers.modelsTitle', {
            count: provider.models.length,
          })}
        </span>
        {(provider.protocol === 'openai-compatible' ||
          provider.protocol === 'ollama') && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={syncingModels}
            className="h-7 gap-1 px-2.5 text-[11px]"
            onClick={() => void onSyncModels(provider)}
          >
            <RefreshCw
              className={cn('h-3 w-3', syncingModels && 'animate-spin')}
            />
            {t('settings.providers.syncModels')}
          </Button>
        )}
      </div>

      {fetchedPreview && fetchedPreview.providerId === provider.id && (
        <div className="space-y-2 rounded-lg border border-brand/30 bg-brand-soft/15 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-foreground">
              {t('settings.providers.fetchedPickTitle', {
                count: fetchedPreview.models.length,
              })}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[11px]"
                onClick={() => onChangeFetchedPreview(() => null)}
              >
                {t('settings.skills.collapse')}
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => void onConfirmFetchedImport()}
              >
                {t('settings.providers.importSelected')}
              </Button>
            </div>
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
            {fetchedPreview.models.map(m => (
              <label
                key={m.id}
                className="flex cursor-pointer items-center justify-between gap-2 rounded bg-canvas/70 px-2 py-1 text-[11px]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(fetchedPreview.selectedIds[m.id])}
                    onChange={e =>
                      onChangeFetchedPreview(prev =>
                        prev
                          ? {
                              ...prev,
                              selectedIds: {
                                ...prev.selectedIds,
                                [m.id]: e.target.checked,
                              },
                            }
                          : null
                      )
                    }
                  />
                  <span className="truncate font-mono">{m.id}</span>
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {m.group}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[140px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={modelQuery}
            onChange={e => setModelQuery(e.target.value)}
            placeholder={t('models.searchPlaceholder')}
            className="h-7 pl-6 text-xs"
          />
        </div>
        <div className="flex items-center gap-1">
          {(['all', 'reasoning', 'vision', 'tools'] as const).map(cap => (
            <button
              key={cap}
              type="button"
              onClick={() => setModelCapFilter(cap)}
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] transition-colors',
                modelCapFilter === cap
                  ? 'border-brand/50 bg-brand-soft font-medium text-brand'
                  : 'border-border/70 text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`models.cap.${cap}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-border/50 rounded-lg border border-border/60 bg-canvas/50">
        {filteredModels.map(model => {
          const modelRef = makeModelRef(provider.id, model.id)
          const isDefaultChat = defaultChatModelRef === modelRef
          const ctx = formatContextWindow(model.contextWindow)
          return (
            <div
              key={model.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <span className="truncate font-mono text-[11px] font-medium text-foreground">
                  {model.id}
                </span>
                {ctx && (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                    {ctx}
                  </span>
                )}
                {isDefaultChat && (
                  <Badge className="h-4 bg-brand px-1.5 text-[9px] text-brand-foreground">
                    {t('settings.providers.defaultBadge')}
                  </Badge>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {CAPABILITY_CONTROLS.map(cap => {
                  const Icon = cap.icon
                  const enabled = model.capabilities[cap.key]
                  return (
                    <button
                      key={cap.key}
                      type="button"
                      title={t(cap.labelKey)}
                      onClick={() =>
                        void useAiStore
                          .getState()
                          .updateModelCapabilities(provider.id, model.id, {
                            [cap.key]: !enabled,
                          })
                      }
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded border transition-colors',
                        enabled
                          ? cap.activeClass
                          : 'border-border/60 text-muted-foreground/40 hover:text-muted-foreground'
                      )}
                    >
                      <Icon className={cap.iconClass} />
                    </button>
                  )
                })}

                {!isDefaultChat && model.enabled && (
                  <button
                    type="button"
                    onClick={() =>
                      void useAiStore.getState().setRoleModel('chat', modelRef)
                    }
                    className="rounded px-1.5 py-0.5 text-[10px] text-brand hover:bg-brand-soft"
                  >
                    {t('settings.providers.setDefault')}
                  </button>
                )}

                <Switch
                  checked={model.enabled}
                  onCheckedChange={() =>
                    void useAiStore
                      .getState()
                      .toggleModelEnabled(provider.id, model.id)
                  }
                />

                {provider.models.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      void useAiStore
                        .getState()
                        .removeModel(provider.id, model.id)
                    }
                    aria-label={`${t('settings.providers.removeModel')} ${model.id}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {provider.protocol !== 'mock' && (
        <div className="flex gap-2">
          <Input
            value={newModelId}
            onChange={e => setNewModelId(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleAddCustomModel()
              }
            }}
            placeholder={t('settings.providers.modelPlaceholder')}
            className="h-7 font-mono text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!newModelId.trim()}
            className="h-7 shrink-0 gap-1 px-2.5 text-[11px]"
            onClick={() => void handleAddCustomModel()}
          >
            <Plus className="h-3 w-3" />
            {t('settings.providers.addModel')}
          </Button>
        </div>
      )}
    </div>
  )
}
