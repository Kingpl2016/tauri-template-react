import { useState, type ChangeEvent } from 'react'
import {
  Brain,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  FolderOpen,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/shared/lib/utils'
import {
  fetchProviderModels,
  testProviderConnection,
} from '../services/ai-client'
import { testMcpConnection } from '../services/mcp-manager'
import { serializeSkillMarkdown } from '../services/skills-manager'
import { PROVIDER_PRESET_TEMPLATES, useAiStore } from '../store'
import type { AiMcpServerConfig, AiProviderConfig } from '../types'

type SettingsTab = 'providers' | 'skills' | 'mcp' | 'safety'

function getEndpointPreview(provider: AiProviderConfig): string {
  const base = provider.baseUrl.trim().replace(/\/+$/, '')
  if (provider.protocol === 'anthropic') {
    return `${base || 'https://api.anthropic.com'}/v1/messages`
  }
  if (provider.protocol === 'google') {
    return `${base || 'https://generativelanguage.googleapis.com'}/v1beta/models/${provider.model || '...'}`
  }
  return `${base || 'https://api.openai.com/v1'}/chat/completions`
}

export function AiSettingsPane({ app }: { app: PluginApp }) {
  const { t } = usePluginTranslation('ai-assistant')
  const [tab, setTab] = useState<SettingsTab>('providers')
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  )
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)
  const [syncingModelsId, setSyncingModelsId] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<
    Record<string, { ok: boolean; message: string }>
  >({})
  const [testingId, setTestingId] = useState<string | null>(null)

  const [showNewSkill, setShowNewSkill] = useState(false)
  const [skillName, setSkillName] = useState('')
  const [skillDesc, setSkillDesc] = useState('')
  const [skillBody, setSkillBody] = useState('')

  const [showNewMcp, setShowNewMcp] = useState(false)
  const [newMcpName, setNewMcpName] = useState('')
  const [newMcpTransport, setNewMcpTransport] = useState<'http' | 'sse'>('http')
  const [newMcpUrl, setNewMcpUrl] = useState('')
  const [newMcpAuth, setNewMcpAuth] = useState('')

  const config = useAiStore(state => state.config)
  const skills = useAiStore(state => state.skills)

  const currentProvider =
    config.providers.find(p => p.id === selectedProviderId) ??
    config.providers.find(p => p.id === config.activeProviderId) ??
    config.providers[0]

  const patchProvider = (id: string, patch: Partial<AiProviderConfig>) => {
    void useAiStore.getState().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p =>
        p.id === id ? { ...p, ...patch } : p
      ),
    }))
  }

  const handleAddPreset = async (template: Omit<AiProviderConfig, 'id'>) => {
    const newId = await useAiStore.getState().addProvider(template)
    setSelectedProviderId(newId)
    setShowApiKey(false)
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
      patchProvider(provider.id, {
        recommendedModels: res.models,
        model: res.models.includes(provider.model)
          ? provider.model
          : (res.models[0] ?? provider.model),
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

  const handleSaveSkill = async () => {
    const cleanDir = skillName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!cleanDir || !skillBody.trim()) {
      app.toast(t('settings.skills.validationError'), 'error')
      return
    }
    const md = serializeSkillMarkdown(cleanDir, skillDesc, skillBody)
    await app.skills.save(cleanDir, md)
    await useAiStore.getState().refreshSkills()
    setSkillName('')
    setSkillDesc('')
    setSkillBody('')
    setShowNewSkill(false)
    app.toast(t('settings.skills.savedToast', { name: cleanDir }), 'success')
  }

  const handleImportSkillFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const raw = await file.text()
    const baseName = file.name
      .replace(/\.md$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const dirName =
      baseName && baseName !== 'skill' ? baseName : `skill-${Date.now()}`
    await app.skills.save(dirName, raw)
    await useAiStore.getState().refreshSkills()
    e.target.value = ''
    app.toast(t('settings.skills.importedToast', { name: dirName }), 'success')
  }

  const handleDeleteSkill = async (dirName: string) => {
    await app.skills.remove(dirName)
    await useAiStore.getState().refreshSkills()
    app.toast(t('settings.skills.deletedToast', { name: dirName }), 'info')
  }

  const handleToggleSkill = (dirName: string, nextEnabled: boolean) => {
    void useAiStore.getState().updateConfig(prev => {
      const set = new Set(prev.disabledSkills)
      if (nextEnabled) set.delete(dirName)
      else set.add(dirName)
      return { ...prev, disabledSkills: Array.from(set) }
    })
  }

  const handleAddMcp = () => {
    if (!newMcpName.trim() || !newMcpUrl.trim()) {
      app.toast(t('settings.mcp.validationError'), 'error')
      return
    }
    const headers: Record<string, string> = {}
    if (newMcpAuth.trim()) {
      headers.Authorization = newMcpAuth.trim().startsWith('Bearer ')
        ? newMcpAuth.trim()
        : `Bearer ${newMcpAuth.trim()}`
    }
    const item: AiMcpServerConfig = {
      id: `mcp-${Date.now()}`,
      name: newMcpName.trim(),
      transport: newMcpTransport,
      url: newMcpUrl.trim(),
      headers,
      enabled: true,
    }
    void useAiStore.getState().updateConfig(prev => ({
      ...prev,
      mcpServers: [...prev.mcpServers, item],
    }))
    setNewMcpName('')
    setNewMcpUrl('')
    setNewMcpAuth('')
    setShowNewMcp(false)
  }

  const handleTestMcp = async (server: AiMcpServerConfig) => {
    setTestingId(server.id)
    const res = await testMcpConnection(server)
    setTestResult(prev => ({
      ...prev,
      [server.id]: {
        ok: res.ok,
        message: res.ok
          ? t('settings.mcp.connected', {
              count: res.tools.length,
              tools:
                res.tools.map(tool => tool.name).join(', ') ||
                t('settings.mcp.noTools'),
            })
          : (res.error ?? t('settings.mcp.failed')),
      },
    }))
    setTestingId(null)
  }

  const tabs: { id: SettingsTab; label: string }[] = [
    {
      id: 'providers',
      label: t('settings.tabs.providers', { count: config.providers.length }),
    },
    {
      id: 'skills',
      label: t('settings.tabs.skills', {
        count: skills.filter(s => s.enabled).length,
      }),
    },
    {
      id: 'mcp',
      label: t('settings.tabs.mcp', { count: config.mcpServers.length }),
    },
    { id: 'safety', label: t('settings.tabs.safety') },
  ]

  const isProviderReady = (p: AiProviderConfig) =>
    p.protocol === 'mock' ||
    p.id === 'ollama' ||
    p.name.toLowerCase().includes('ollama') ||
    p.apiKey.trim().length > 0

  return (
    <div className="space-y-4 text-xs">
      {/* Top Segmented Sub-Navigation + Config Folder Link */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs transition-all',
                tab === t.id
                  ? 'bg-canvas font-medium text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
          onClick={() => void app.config.openDir()}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          config/ai.json
        </Button>
      </div>

      {/* Tab 1: Master-Detail User-Managed Providers */}
      {tab === 'providers' && currentProvider && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Left Provider Selector List + Add Button */}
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
                  className="w-64 p-1.5 space-y-0.5"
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
                      <span className="text-xs font-medium text-foreground">
                        {tpl.name}
                      </span>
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

            <div className="space-y-1">
              {config.providers.map(provider => {
                const isSelected = provider.id === currentProvider.id
                const isActive = provider.id === config.activeProviderId
                const ready = isProviderReady(provider)

                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => {
                      setSelectedProviderId(provider.id)
                      setShowApiKey(false)
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-start transition-all',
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
                      <div className="truncate pl-3 font-mono text-[10px] text-muted-foreground">
                        {provider.model}
                      </div>
                    </div>

                    {isActive ? (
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

          {/* Right Focused Detail Panel */}
          <div className="rounded-xl border border-border/70 bg-background/50 p-4 space-y-4 md:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Input
                  value={currentProvider.name}
                  onChange={e =>
                    patchProvider(currentProvider.id, { name: e.target.value })
                  }
                  aria-label={t('settings.providers.nameAria')}
                  className="h-7 w-full max-w-[220px] border-transparent bg-transparent px-1.5 text-sm font-semibold hover:border-border/60 focus-visible:border-border focus-visible:bg-canvas"
                />
                {currentProvider.subtitle && (
                  <p className="px-1.5 text-[11px] text-muted-foreground">
                    {currentProvider.subtitle}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {config.activeProviderId !== currentProvider.id && (
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      void useAiStore.getState().updateConfig(prev => ({
                        ...prev,
                        activeProviderId: currentProvider.id,
                      }))
                    }
                  >
                    {t('settings.providers.setDefault')}
                  </Button>
                )}
                <Switch
                  checked={currentProvider.enabled}
                  onCheckedChange={checked =>
                    patchProvider(currentProvider.id, { enabled: checked })
                  }
                />
                {config.providers.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    title={t('settings.providers.delete')}
                    aria-label={t('settings.providers.delete')}
                    onClick={() =>
                      void handleDeleteProvider(currentProvider.id)
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {currentProvider.protocol === 'mock' ? (
              <div className="rounded-xl border border-brand/25 bg-brand-soft/30 p-3.5 text-xs leading-relaxed text-foreground/90 space-y-1.5">
                <div className="flex items-center gap-1.5 font-medium text-brand">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('settings.providers.mockTitle')}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('settings.providers.mockDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        type={showApiKey ? 'text' : 'password'}
                        value={currentProvider.apiKey}
                        onChange={e =>
                          patchProvider(currentProvider.id, {
                            apiKey: e.target.value,
                          })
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
                      disabled={testingId === currentProvider.id}
                      className="h-8 shrink-0 text-xs"
                      onClick={() => void handleTestProvider(currentProvider)}
                    >
                      {testingId === currentProvider.id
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
                      {currentProvider.protocol}
                    </span>
                  </div>
                  <Input
                    value={currentProvider.baseUrl}
                    onChange={e =>
                      patchProvider(currentProvider.id, {
                        baseUrl: e.target.value,
                      })
                    }
                    placeholder={t('settings.providers.baseUrlPlaceholder')}
                    className="h-8 font-mono text-xs"
                  />
                  <div className="truncate font-mono text-[10px] text-muted-foreground/80">
                    {t('settings.providers.endpointPreview', {
                      url: getEndpointPreview(currentProvider),
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">
                      {t('settings.providers.model')}
                    </Label>
                    {currentProvider.protocol === 'openai-compatible' && (
                      <button
                        type="button"
                        disabled={syncingModelsId === currentProvider.id}
                        onClick={() => void handleSyncModels(currentProvider)}
                        className="inline-flex items-center gap-1 text-[11px] text-brand hover:underline disabled:opacity-50"
                      >
                        <RefreshCw
                          className={cn(
                            'h-3 w-3',
                            syncingModelsId === currentProvider.id &&
                              'animate-spin'
                          )}
                        />
                        {t('settings.providers.syncModels')}
                      </button>
                    )}
                  </div>

                  {currentProvider.recommendedModels &&
                    currentProvider.recommendedModels.length > 0 && (
                      <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                        {currentProvider.recommendedModels.map(modelId => {
                          const selected = currentProvider.model === modelId
                          return (
                            <button
                              key={modelId}
                              type="button"
                              onClick={() =>
                                patchProvider(currentProvider.id, {
                                  model: modelId,
                                })
                              }
                              className={cn(
                                'rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-colors',
                                selected
                                  ? 'border-brand/50 bg-brand-soft font-medium text-brand'
                                  : 'border-border/70 bg-canvas/70 text-muted-foreground hover:text-foreground'
                              )}
                            >
                              {modelId}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  <Input
                    value={currentProvider.model}
                    onChange={e =>
                      patchProvider(currentProvider.id, {
                        model: e.target.value,
                      })
                    }
                    placeholder={t('settings.providers.modelPlaceholder')}
                    className="h-8 font-mono text-xs"
                  />
                </div>

                {testResult[currentProvider.id] && (
                  <div
                    className={cn(
                      'flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px]',
                      testResult[currentProvider.id]?.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-destructive/30 bg-destructive/10 text-destructive'
                    )}
                  >
                    {testResult[currentProvider.id]?.ok ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="break-words">
                      {testResult[currentProvider.id]?.message}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Skills */}
      {tab === 'skills' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('settings.skills.dirPrefix')}
              <code className="font-mono">skills/&lt;name&gt;/SKILL.md</code>
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                className="h-7 gap-1 text-xs"
                onClick={() => setShowNewSkill(prev => !prev)}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('settings.skills.newSkill')}
              </Button>
              <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-accent">
                <Upload className="h-3.5 w-3.5" />
                <span>{t('settings.skills.importMd')}</span>
                <input
                  type="file"
                  accept=".md,.markdown"
                  className="hidden"
                  onChange={e => void handleImportSkillFile(e)}
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() => void app.skills.openDir()}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {t('settings.skills.openDir')}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                title={t('settings.skills.refresh')}
                onClick={() => void useAiStore.getState().refreshSkills()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {showNewSkill && (
            <div className="rounded-xl border border-brand/30 bg-brand-soft/15 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {t('settings.skills.createTitle')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewSkill(false)}
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  {t('settings.skills.collapse')}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={skillName}
                  onChange={e => setSkillName(e.target.value)}
                  placeholder={t('settings.skills.idPlaceholder')}
                  className="h-8 font-mono text-xs"
                />
                <Input
                  value={skillDesc}
                  onChange={e => setSkillDesc(e.target.value)}
                  placeholder={t('settings.skills.descPlaceholder')}
                  className="h-8 text-xs"
                />
              </div>
              <Textarea
                rows={4}
                value={skillBody}
                onChange={e => setSkillBody(e.target.value)}
                placeholder={t('settings.skills.bodyPlaceholder')}
                className="font-mono text-xs"
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => void handleSaveSkill()}
                >
                  {t('settings.skills.save')}
                </Button>
              </div>
            </div>
          )}

          <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
            {skills.map(skill => (
              <div
                key={`${skill.source}:${skill.dirName}`}
                className="flex items-start justify-between gap-3 p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-brand" />
                    <span className="font-medium text-foreground">
                      {skill.name}
                    </span>
                    <Badge variant="secondary" className="h-4 text-[10px]">
                      {skill.source}
                    </Badge>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {skill.description || t('settings.skills.noDesc')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {skill.source === 'user' && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSkill(skill.dirName)}
                      aria-label={t('settings.skills.deleteAria', {
                        name: skill.name,
                      })}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <Switch
                    checked={skill.enabled}
                    onCheckedChange={checked =>
                      handleToggleSkill(skill.dirName, checked)
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: MCP */}
      {tab === 'mcp' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {t('settings.mcp.hint')}
            </span>
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => setShowNewMcp(prev => !prev)}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('settings.mcp.addMcp')}
            </Button>
          </div>

          {showNewMcp && (
            <div className="rounded-xl border border-brand/30 bg-brand-soft/15 p-3.5 space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  value={newMcpName}
                  onChange={e => setNewMcpName(e.target.value)}
                  placeholder={t('settings.mcp.namePlaceholder')}
                  className="h-8 text-xs"
                />
                <Select
                  value={newMcpTransport}
                  onValueChange={v => setNewMcpTransport(v as 'http' | 'sse')}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="http">Streamable HTTP</SelectItem>
                    <SelectItem value="sse">SSE</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="password"
                  value={newMcpAuth}
                  onChange={e => setNewMcpAuth(e.target.value)}
                  placeholder={t('settings.mcp.authPlaceholder')}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="flex gap-2">
                <Input
                  value={newMcpUrl}
                  onChange={e => setNewMcpUrl(e.target.value)}
                  placeholder="https://example.com/mcp"
                  className="h-8 flex-1 font-mono text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={handleAddMcp}
                >
                  {t('settings.mcp.save')}
                </Button>
              </div>
            </div>
          )}

          {config.mcpServers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
              {t('settings.mcp.empty')}
            </div>
          ) : (
            <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
              {config.mcpServers.map(srv => (
                <div key={srv.id} className="space-y-2 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Wrench className="h-3.5 w-3.5 shrink-0 text-brand" />
                      <span className="truncate font-medium text-foreground">
                        {srv.name}
                      </span>
                      <Badge
                        variant="outline"
                        className="h-4 text-[10px] uppercase"
                      >
                        {srv.transport}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={testingId === srv.id}
                        className="h-6 text-[11px]"
                        onClick={() => void handleTestMcp(srv)}
                      >
                        {testingId === srv.id
                          ? t('settings.mcp.testing')
                          : t('settings.mcp.test')}
                      </Button>
                      <button
                        type="button"
                        onClick={() =>
                          void useAiStore.getState().updateConfig(prev => ({
                            ...prev,
                            mcpServers: prev.mcpServers.filter(
                              m => m.id !== srv.id
                            ),
                          }))
                        }
                        aria-label={t('settings.mcp.removeAria', {
                          name: srv.name,
                        })}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <Switch
                        checked={srv.enabled}
                        onCheckedChange={checked =>
                          void useAiStore.getState().updateConfig(prev => ({
                            ...prev,
                            mcpServers: prev.mcpServers.map(m =>
                              m.id === srv.id ? { ...m, enabled: checked } : m
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {srv.url}
                  </div>
                  {testResult[srv.id] && (
                    <div className="text-[11px] text-muted-foreground">
                      {testResult[srv.id]?.message}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Safety & System Prompt */}
      {tab === 'safety' && (
        <div className="space-y-4">
          <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
            <div className="flex items-center justify-between gap-3 p-3.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  {t('settings.safety.autoApproveUi')}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('settings.safety.autoApproveUiDesc')}
                </p>
              </div>
              <Switch
                checked={config.autoApproveSafeUi}
                onCheckedChange={checked =>
                  void useAiStore.getState().updateConfig(prev => ({
                    ...prev,
                    autoApproveSafeUi: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Shield className="h-3.5 w-3.5 text-amber-500" />
                  {t('settings.safety.autoApproveCommands')}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('settings.safety.autoApproveCommandsDesc')}
                </p>
              </div>
              <Switch
                checked={config.autoApproveCommands}
                onCheckedChange={checked =>
                  void useAiStore.getState().updateConfig(prev => ({
                    ...prev,
                    autoApproveCommands: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Brain className="h-3.5 w-3.5 text-brand" />
                  {t('settings.safety.enableThinking')}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('settings.safety.enableThinkingDesc')}
                </p>
              </div>
              <Switch
                checked={config.enableThinking}
                onCheckedChange={checked =>
                  void useAiStore.getState().updateConfig(prev => ({
                    ...prev,
                    enableThinking: checked,
                  }))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">
              {t('settings.safety.systemPrompt')}
            </Label>
            <Textarea
              rows={4}
              value={config.systemPrompt}
              onChange={e =>
                void useAiStore.getState().updateConfig(prev => ({
                  ...prev,
                  systemPrompt: e.target.value,
                }))
              }
              className="text-xs leading-relaxed"
            />
          </div>
        </div>
      )}
    </div>
  )
}
