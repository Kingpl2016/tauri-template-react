import { useState } from 'react'
import { ChevronRight, Plus, Search } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import { ModelSelectorPopover } from '../../components/ai/ModelSelectorPopover'
import {
  fetchProviderModels,
  testProviderConnection,
} from '../../services/ai-client'
import { PROVIDER_PRESET_TEMPLATES, useAiStore } from '../../store'
import type { AiConfigFile, AiModelRole, AiProviderConfig } from '../../types'
import { ProviderDetailForm } from './ProviderDetailForm'
import {
  ProviderModelsSection,
  type FetchedModelsPreview,
} from './ProviderModelsSection'
import { isProviderReady, type ProviderTestResult } from './utils'

const ROLE_CARDS: readonly { role: AiModelRole; labelKey: string }[] = [
  { role: 'chat', labelKey: 'settings.roles.chat' },
  { role: 'fast', labelKey: 'settings.roles.fast' },
  { role: 'reasoning', labelKey: 'settings.roles.reasoning' },
]

export function ProvidersSettingsTab({ config }: { config: AiConfigFile }) {
  const { t } = usePluginTranslation('ai-assistant')
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  )
  const [providerQuery, setProviderQuery] = useState('')
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [syncingModelsId, setSyncingModelsId] = useState<string | null>(null)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<
    Record<string, ProviderTestResult>
  >({})
  const [fetchedPreview, setFetchedPreview] =
    useState<FetchedModelsPreview | null>(null)

  const defaultChatProviderId = config.roles.chat.split('::')[0]
  const currentProvider =
    config.providers.find(p => p.id === selectedProviderId) ??
    config.providers.find(p => p.id === defaultChatProviderId) ??
    config.providers[0]

  if (!currentProvider) {
    return null
  }

  const filteredProviders = config.providers.filter(p =>
    providerQuery.trim()
      ? p.name.toLowerCase().includes(providerQuery.trim().toLowerCase())
      : true
  )

  const patchProvider = (
    id: string,
    patch: Partial<AiProviderConfig>,
    debounceSave = false
  ) => {
    void useAiStore.getState().updateConfig(
      prev => ({
        ...prev,
        providers: prev.providers.map(p =>
          p.id === id ? { ...p, ...patch } : p
        ),
      }),
      { debounceSave }
    )
  }

  const handleAddPreset = async (template: Omit<AiProviderConfig, 'id'>) => {
    const newId = await useAiStore.getState().addProvider(template)
    setSelectedProviderId(newId)
    setAddMenuOpen(false)
  }

  const handleDeleteProvider = async (id: string) => {
    if (config.providers.length <= 1) return
    await useAiStore.getState().deleteProvider(id)
    if (selectedProviderId === id) {
      setSelectedProviderId(null)
    }
  }

  const handleTestProvider = async (provider: AiProviderConfig) => {
    setTestingId(provider.id)
    const res = await testProviderConnection(provider)
    setTestResult(prev => ({ ...prev, [provider.id]: res }))
    setTestingId(null)
  }

  const handleSyncModels = async (provider: AiProviderConfig) => {
    setSyncingModelsId(provider.id)
    const res = await fetchProviderModels(provider)
    if (res.ok && res.models.length > 0) {
      const existingIds = new Set(provider.models.map(m => m.id))
      const selectedMap: Record<string, boolean> = {}
      for (const m of res.models) {
        selectedMap[m.id] = existingIds.has(m.id)
      }
      if (existingIds.size === 0) {
        for (const m of res.models.slice(0, 5)) {
          selectedMap[m.id] = true
        }
      }
      setFetchedPreview({
        providerId: provider.id,
        models: res.models,
        selectedIds: selectedMap,
      })
      setTestResult(prev => ({
        ...prev,
        [provider.id]: {
          ok: true,
          message: t('settings.providers.syncedCount', {
            count: res.models.length,
          }),
        },
      }))
    } else {
      setTestResult(prev => ({
        ...prev,
        [provider.id]: {
          ok: false,
          message: res.error ?? t('settings.providers.syncEmpty'),
        },
      }))
    }
    setSyncingModelsId(null)
  }

  const handleConfirmFetchedImport = async () => {
    if (!fetchedPreview) return
    const chosen = fetchedPreview.models
      .filter(m => fetchedPreview.selectedIds[m.id])
      .map(m => ({ ...m, enabled: true }))
    if (chosen.length > 0) {
      await useAiStore
        .getState()
        .mergeFetchedModels(fetchedPreview.providerId, chosen)
    }
    setFetchedPreview(null)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border border-border/70 bg-background/50 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('settings.roles.title')}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {t('settings.roles.subtitle')}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {ROLE_CARDS.map(({ role, labelKey }) => (
            <div key={role} className="space-y-1">
              <div className="text-[11px] text-muted-foreground">
                {t(labelKey)}
              </div>
              <ModelSelectorPopover
                config={config}
                value={config.roles[role]}
                ariaLabel={t(labelKey)}
                onChange={ref =>
                  void useAiStore.getState().setRoleModel(role, ref)
                }
                onToggleFavorite={ref =>
                  void useAiStore.getState().toggleFavoriteModel(ref)
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="space-y-2 md:col-span-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t('settings.providers.addedList')}
            </span>
            <Popover open={addMenuOpen} onOpenChange={setAddMenuOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 gap-1 px-2 text-[11px]"
                >
                  <Plus className="h-3 w-3" />
                  {t('settings.providers.add')}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="max-h-80 w-64 space-y-0.5 overflow-y-auto p-1.5"
              >
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                  {t('settings.providers.presetTitle')}
                </div>
                {PROVIDER_PRESET_TEMPLATES.map(tpl => (
                  <button
                    key={`${tpl.protocol}:${tpl.name}`}
                    type="button"
                    onClick={() => void handleAddPreset(tpl)}
                    className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-start transition-colors hover:bg-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {tpl.name}
                      </span>
                      <span className="font-mono text-[9px] text-muted-foreground">
                        {tpl.models.length}
                      </span>
                    </div>
                    {tpl.subtitle && (
                      <span className="line-clamp-1 text-[10px] text-muted-foreground">
                        {tpl.subtitle}
                      </span>
                    )}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>

          {config.providers.length > 3 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={providerQuery}
                onChange={e => setProviderQuery(e.target.value)}
                placeholder={t('settings.providers.searchPlaceholder')}
                className="h-7 pl-6 text-xs"
              />
            </div>
          )}

          <div className="space-y-1">
            {filteredProviders.map(provider => {
              const isSelected = provider.id === currentProvider.id
              const isChatDefault = provider.id === defaultChatProviderId
              const ready = isProviderReady(provider)
              const enabledCount = provider.models.filter(m => m.enabled).length

              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => {
                    setSelectedProviderId(provider.id)
                    setFetchedPreview(null)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition-all',
                    isSelected
                      ? 'border-brand/50 bg-brand-soft/40 shadow-2xs'
                      : 'border-border/60 bg-background/40 hover:border-border hover:bg-background/80'
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          !provider.enabled
                            ? 'bg-muted-foreground/30'
                            : ready
                              ? 'bg-emerald-500'
                              : 'bg-amber-500/70'
                        )}
                      />
                      <span className="truncate font-medium text-foreground">
                        {provider.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 pl-3 font-mono text-[10px] text-muted-foreground">
                      <span>
                        {enabledCount}/{provider.models.length}{' '}
                        {t('settings.providers.modelsUnit')}
                      </span>
                    </div>
                  </div>

                  {isChatDefault ? (
                    <Badge className="h-4 shrink-0 bg-brand px-1.5 text-[10px] text-brand-foreground">
                      {t('settings.providers.defaultBadge')}
                    </Badge>
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-4 md:col-span-8">
          <ProviderDetailForm
            key={currentProvider.id}
            provider={currentProvider}
            canDelete={config.providers.length > 1}
            testing={testingId === currentProvider.id}
            testResult={testResult[currentProvider.id]}
            onPatch={patchProvider}
            onDelete={handleDeleteProvider}
            onTest={handleTestProvider}
          />

          <ProviderModelsSection
            provider={currentProvider}
            defaultChatModelRef={config.roles.chat}
            syncingModels={syncingModelsId === currentProvider.id}
            fetchedPreview={fetchedPreview}
            onSyncModels={handleSyncModels}
            onChangeFetchedPreview={setFetchedPreview}
            onConfirmFetchedImport={handleConfirmFetchedImport}
          />
        </div>
      </div>
    </div>
  )
}
