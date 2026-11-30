import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import type { AiProviderConfig } from '../../types'
import { getEndpointPreview, type ProviderTestResult } from './utils'

export function ProviderDetailForm({
  provider,
  canDelete,
  testing,
  testResult,
  onPatch,
  onDelete,
  onTest,
}: {
  provider: AiProviderConfig
  canDelete: boolean
  testing: boolean
  testResult?: ProviderTestResult
  onPatch: (
    id: string,
    patch: Partial<AiProviderConfig>,
    debounceSave?: boolean
  ) => void
  onDelete: (id: string) => Promise<void>
  onTest: (provider: AiProviderConfig) => Promise<void>
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [showApiKey, setShowApiKey] = useState(false)
  const [showAdvancedHeaders, setShowAdvancedHeaders] = useState(false)
  const [newHeaderKey, setNewHeaderKey] = useState('')
  const [newHeaderValue, setNewHeaderValue] = useState('')

  const handleAddHeader = () => {
    if (!newHeaderKey.trim()) return
    onPatch(provider.id, {
      headers: {
        ...(provider.headers ?? {}),
        [newHeaderKey.trim()]: newHeaderValue.trim(),
      },
    })
    setNewHeaderKey('')
    setNewHeaderValue('')
  }

  const handleRemoveHeader = (key: string) => {
    if (!provider.headers) return
    const next = Object.fromEntries(
      Object.entries(provider.headers).filter(([k]) => k !== key)
    )
    onPatch(provider.id, {
      headers: Object.keys(next).length > 0 ? next : undefined,
    })
  }

  return (
    <div className="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <Input
            value={provider.name}
            onChange={e => onPatch(provider.id, { name: e.target.value }, true)}
            aria-label={t('settings.providers.nameAria')}
            className="h-7 w-full max-w-[220px] border-transparent bg-transparent px-1.5 text-sm font-semibold hover:border-border/60 focus-visible:border-border focus-visible:bg-canvas"
          />
          {provider.subtitle && (
            <p className="px-1.5 text-[11px] text-muted-foreground">
              {provider.subtitle}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Switch
            checked={provider.enabled}
            onCheckedChange={checked =>
              onPatch(provider.id, { enabled: checked })
            }
          />
          {canDelete && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              title={t('settings.providers.delete')}
              aria-label={t('settings.providers.delete')}
              onClick={() => void onDelete(provider.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {provider.protocol === 'mock' ? (
        <div className="space-y-1.5 rounded-xl border border-brand/25 bg-brand-soft/30 p-3.5 text-xs leading-relaxed text-foreground/90">
          <div className="flex items-center gap-1.5 font-medium text-brand">
            <Sparkles className="h-3.5 w-3.5" />
            {t('settings.providers.mockTitle')}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {t('settings.providers.mockDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">API Key</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showApiKey ? 'text' : 'password'}
                  value={provider.apiKey}
                  onChange={e =>
                    onPatch(provider.id, { apiKey: e.target.value }, true)
                  }
                  placeholder={t('settings.providers.apiKeyPlaceholder')}
                  className="h-8 pr-8 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(prev => !prev)}
                  aria-label={
                    showApiKey
                      ? t('settings.providers.hideKey')
                      : t('settings.providers.showKey')
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showApiKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={testing}
                className="h-8 shrink-0 text-xs"
                onClick={() => void onTest(provider)}
              >
                {testing
                  ? t('settings.providers.checking')
                  : t('settings.providers.testConnection')}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">
                {t('settings.providers.baseUrl')}
              </Label>
              <span className="font-mono text-[10px] text-muted-foreground">
                {provider.protocol}
              </span>
            </div>
            <Input
              value={provider.baseUrl}
              onChange={e =>
                onPatch(provider.id, { baseUrl: e.target.value }, true)
              }
              placeholder={t('settings.providers.baseUrlPlaceholder')}
              className="h-8 font-mono text-xs"
            />
            <div className="truncate font-mono text-[10px] text-muted-foreground/80">
              {t('settings.providers.endpointPreview', {
                url: getEndpointPreview(provider),
              })}
            </div>
          </div>

          <div className="border-t border-border/50 pt-2">
            <button
              type="button"
              onClick={() => setShowAdvancedHeaders(prev => !prev)}
              className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              {showAdvancedHeaders ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
              {t('settings.providers.customHeaders')}
              {provider.headers && Object.keys(provider.headers).length > 0 && (
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  {Object.keys(provider.headers).length}
                </span>
              )}
            </button>

            {showAdvancedHeaders && (
              <div className="mt-2 space-y-2">
                {Object.entries(provider.headers ?? {}).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-canvas/70 px-2 py-1 font-mono text-[11px]"
                  >
                    <span className="truncate">
                      {k}: {v}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveHeader(k)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <Input
                    value={newHeaderKey}
                    onChange={e => setNewHeaderKey(e.target.value)}
                    placeholder="HTTP-Referer"
                    className="h-7 font-mono text-[11px]"
                  />
                  <Input
                    value={newHeaderValue}
                    onChange={e => setNewHeaderValue(e.target.value)}
                    placeholder="https://example.com"
                    className="h-7 font-mono text-[11px]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={handleAddHeader}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {testResult && (
            <div
              className={cn(
                'flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px]',
                testResult.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
              )}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span className="break-words">{testResult.message}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
