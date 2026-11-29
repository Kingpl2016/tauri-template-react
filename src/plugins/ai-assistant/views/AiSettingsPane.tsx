import { useState, type ChangeEvent } from 'react'
import {
  CheckCircle2,
  FolderOpen,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react'
import type { PluginApp } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { testProviderConnection } from '../services/ai-client'
import { testMcpConnection } from '../services/mcp-manager'
import { serializeSkillMarkdown } from '../services/skills-manager'
import { useAiStore } from '../store'
import type {
  AiMcpServerConfig,
  AiProviderConfig,
  AiProviderProtocol,
} from '../types'

type SettingsTab = 'providers' | 'skills' | 'mcp' | 'safety'

export function AiSettingsPane({ app }: { app: PluginApp }) {
  const [tab, setTab] = useState<SettingsTab>('providers')
  const [testResult, setTestResult] = useState<Record<string, string>>({})
  const [testingId, setTestingId] = useState<string | null>(null)

  const [skillName, setSkillName] = useState('')
  const [skillDesc, setSkillDesc] = useState('')
  const [skillBody, setSkillBody] = useState('')

  const [newMcpName, setNewMcpName] = useState('')
  const [newMcpTransport, setNewMcpTransport] = useState<'http' | 'sse'>('http')
  const [newMcpUrl, setNewMcpUrl] = useState('')
  const [newMcpAuth, setNewMcpAuth] = useState('')

  const config = useAiStore(state => state.config)
  const skills = useAiStore(state => state.skills)

  const patchProvider = (id: string, patch: Partial<AiProviderConfig>) => {
    void useAiStore.getState().updateConfig(prev => ({
      ...prev,
      providers: prev.providers.map(p =>
        p.id === id ? { ...p, ...patch } : p
      ),
    }))
  }

  const handleAddCustomProvider = () => {
    const id = `custom-${Date.now()}`
    const created: AiProviderConfig = {
      id,
      name: '自定义 OpenAI 兼容',
      protocol: 'openai-compatible',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      enabled: true,
      supportsReasoning: false,
    }
    void useAiStore.getState().updateConfig(prev => ({
      ...prev,
      activeProviderId: id,
      providers: [...prev.providers, created],
    }))
  }

  const handleTestProvider = async (provider: AiProviderConfig) => {
    setTestingId(provider.id)
    const res = await testProviderConnection(provider)
    setTestResult(prev => ({ ...prev, [provider.id]: res.message }))
    setTestingId(null)
  }

  const handleSaveSkill = async () => {
    const cleanDir = skillName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!cleanDir || !skillBody.trim()) {
      app.toast('请填写技能英文标识（a-z0-9_-）和指令正文', 'error')
      return
    }
    const md = serializeSkillMarkdown(cleanDir, skillDesc, skillBody)
    await app.skills.save(cleanDir, md)
    await useAiStore.getState().refreshSkills()
    setSkillName('')
    setSkillDesc('')
    setSkillBody('')
    app.toast(
      `技能 ${cleanDir} 已保存到 skills/${cleanDir}/SKILL.md`,
      'success'
    )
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
    app.toast(`已导入技能至 skills/${dirName}/SKILL.md`, 'success')
  }

  const handleDeleteSkill = async (dirName: string) => {
    await app.skills.remove(dirName)
    await useAiStore.getState().refreshSkills()
    app.toast(`已删除技能 ${dirName}`, 'info')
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
      app.toast('请填写 MCP 名称与端点 URL', 'error')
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
  }

  const handleTestMcp = async (server: AiMcpServerConfig) => {
    setTestingId(server.id)
    const res = await testMcpConnection(server)
    setTestResult(prev => ({
      ...prev,
      [server.id]: res.ok
        ? `连接成功（${res.tools.length} 个工具）: ${res.tools.map(t => t.name).join(', ') || '无'}`
        : (res.error ?? '连接失败'),
    }))
    setTestingId(null)
  }

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'providers', label: '模型服务商' },
    { id: 'skills', label: 'Skills 技能' },
    { id: 'mcp', label: 'MCP 服务' },
    { id: 'safety', label: '控制与权限' },
  ]

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
        <div className="flex items-center gap-1">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                tab === t.id
                  ? 'bg-brand-soft text-brand'
                  : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={() => void app.config.openDir()}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          打开 config 目录 (ai.json)
        </Button>
      </div>

      {tab === 'providers' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">
              配置持久化至 <code className="font-mono">config/ai.json</code>
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={handleAddCustomProvider}
            >
              <Plus className="h-3.5 w-3.5" />
              添加自定义服务商
            </Button>
          </div>

          <div className="space-y-2.5">
            {config.providers.map(provider => {
              const isActive = config.activeProviderId === provider.id
              return (
                <div
                  key={provider.id}
                  className={cn(
                    'rounded-xl border p-3 space-y-2.5',
                    isActive
                      ? 'border-brand/50 bg-brand-soft/20'
                      : 'border-border/70 bg-background/50'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={provider.name}
                        onChange={e =>
                          patchProvider(provider.id, { name: e.target.value })
                        }
                        className="h-7 w-44 text-xs font-medium"
                      />
                      {isActive && (
                        <Badge className="h-5 bg-brand text-[10px] text-brand-foreground">
                          当前使用
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!isActive && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-6 text-[11px]"
                          onClick={() =>
                            void useAiStore.getState().updateConfig(prev => ({
                              ...prev,
                              activeProviderId: provider.id,
                            }))
                          }
                        >
                          设为默认
                        </Button>
                      )}
                      <Switch
                        checked={provider.enabled}
                        onCheckedChange={checked =>
                          patchProvider(provider.id, { enabled: checked })
                        }
                      />
                    </div>
                  </div>

                  {provider.protocol !== 'mock' && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">协议类型</Label>
                        <Select
                          value={provider.protocol}
                          onValueChange={val =>
                            patchProvider(provider.id, {
                              protocol: val as AiProviderProtocol,
                            })
                          }
                        >
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="openai-compatible">
                              OpenAI Compatible (OpenAI/DeepSeek/Ollama)
                            </SelectItem>
                            <SelectItem value="anthropic">
                              Anthropic Claude
                            </SelectItem>
                            <SelectItem value="google">
                              Google Gemini
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">模型 ID</Label>
                        <Input
                          value={provider.model}
                          onChange={e =>
                            patchProvider(provider.id, {
                              model: e.target.value,
                            })
                          }
                          placeholder="e.g. deepseek-chat / gpt-4o"
                          className="h-7 text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">Base URL（可选）</Label>
                        <Input
                          value={provider.baseUrl}
                          onChange={e =>
                            patchProvider(provider.id, {
                              baseUrl: e.target.value,
                            })
                          }
                          placeholder="https://api.openai.com/v1"
                          className="h-7 text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">API Key</Label>
                        <Input
                          type="password"
                          value={provider.apiKey}
                          onChange={e =>
                            patchProvider(provider.id, {
                              apiKey: e.target.value,
                            })
                          }
                          placeholder="sk-..."
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="truncate text-[11px] text-muted-foreground">
                      {testResult[provider.id] ?? ''}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={testingId === provider.id}
                      className="h-6 shrink-0 text-[11px]"
                      onClick={() => void handleTestProvider(provider)}
                    >
                      {testingId === provider.id ? '测试中…' : '测试连接'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'skills' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">
              自动扫描 <code className="font-mono">skills/*/SKILL.md</code>{' '}
              与插件自带技能
            </span>
            <div className="flex items-center gap-1.5">
              <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-accent">
                <Upload className="h-3.5 w-3.5" />
                <span>导入 .md</span>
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
                onClick={() => void useAiStore.getState().refreshSkills()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                刷新
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() => void app.skills.openDir()}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                打开 skills 目录
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {skills.map(skill => (
              <div
                key={`${skill.source}:${skill.dirName}`}
                className="flex items-start justify-between gap-2 rounded-lg border border-border/70 bg-background/60 p-2.5"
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
                  <p className="text-[11px] text-muted-foreground">
                    {skill.description || '无描述'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {skill.source === 'user' && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSkill(skill.dirName)}
                      aria-label={`删除技能 ${skill.name}`}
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

          <div className="rounded-xl border border-border/70 bg-muted/25 p-3 space-y-2">
            <div className="font-medium text-foreground">
              新建技能到 skills/&lt;name&gt;/SKILL.md
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={skillName}
                onChange={e => setSkillName(e.target.value)}
                placeholder="英文标识 (如 release-notes)"
                className="h-7 text-xs font-mono"
              />
              <Input
                value={skillDesc}
                onChange={e => setSkillDesc(e.target.value)}
                placeholder="触发条件描述 (供模型按需匹配)"
                className="h-7 text-xs"
              />
            </div>
            <Textarea
              rows={3}
              value={skillBody}
              onChange={e => setSkillBody(e.target.value)}
              placeholder="# 指令正文（Markdown）"
              className="text-xs font-mono"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                className="h-7 text-xs"
                onClick={() => void handleSaveSkill()}
              >
                保存至 skills 目录
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'mcp' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border/70 bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
            纯前端模式支持 <strong>Streamable HTTP</strong> 与{' '}
            <strong>SSE</strong> 协议的 MCP Server。本地 CLI 型（stdio）MCP
            请通过 <code className="font-mono">supergateway</code> 或{' '}
            <code className="font-mono">mcp-proxy</code> 转为 HTTP/SSE
            端点接入。
          </div>

          <div className="space-y-2">
            {config.mcpServers.map(srv => (
              <div
                key={srv.id}
                className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Wrench className="h-3.5 w-3.5 shrink-0 text-brand" />
                    <span className="truncate font-medium">{srv.name}</span>
                    <Badge
                      variant="outline"
                      className="h-4 text-[10px] uppercase"
                    >
                      {srv.transport}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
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
                      aria-label={`移除 ${srv.name}`}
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
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-muted-foreground">
                    {testResult[srv.id] ?? ''}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={testingId === srv.id}
                    className="h-6 shrink-0 text-[11px]"
                    onClick={() => void handleTestMcp(srv)}
                  >
                    {testingId === srv.id ? '拉取中…' : '测试并拉取工具'}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/25 p-3 space-y-2">
            <div className="font-medium text-foreground">添加 MCP Server</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Input
                value={newMcpName}
                onChange={e => setNewMcpName(e.target.value)}
                placeholder="名称 (如 github)"
                className="h-7 text-xs"
              />
              <Select
                value={newMcpTransport}
                onValueChange={v => setNewMcpTransport(v as 'http' | 'sse')}
              >
                <SelectTrigger className="h-7 text-xs">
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
                placeholder="Bearer Token (可选)"
                className="h-7 text-xs font-mono"
              />
            </div>
            <div className="flex gap-2">
              <Input
                value={newMcpUrl}
                onChange={e => setNewMcpUrl(e.target.value)}
                placeholder="https://example.com/mcp"
                className="h-7 flex-1 text-xs font-mono"
              />
              <Button
                type="button"
                size="sm"
                className="h-7 text-xs"
                onClick={handleAddMcp}
              >
                添加
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'safety' && (
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-border/70 bg-background/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  自动批准安全界面操作
                </div>
                <p className="text-[11px] text-muted-foreground">
                  允许 AI 直接切换深浅色主题、画布风格、侧栏开关与专注模式。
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

            <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium">
                  <Shield className="h-3.5 w-3.5 text-amber-500" />
                  自动批准软件命令执行
                </div>
                <p className="text-[11px] text-muted-foreground">
                  关闭时，AI 执行命令、调用插件服务或 MCP 工具会先弹出确认卡片。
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
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">全局系统提示词 (System Prompt)</Label>
            <Textarea
              rows={4}
              value={config.systemPrompt}
              onChange={e =>
                void useAiStore.getState().updateConfig(prev => ({
                  ...prev,
                  systemPrompt: e.target.value,
                }))
              }
              className="text-xs"
            />
          </div>
        </div>
      )}
    </div>
  )
}
