import { useState } from 'react'
import { Plus, Trash2, Wrench } from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { testMcpConnection } from '../../services/mcp-manager'
import { useAiStore } from '../../store'
import type { AiMcpServerConfig } from '../../types'

export function McpSettingsTab({
  app,
  servers,
}: {
  app: PluginApp
  servers: readonly AiMcpServerConfig[]
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [showNewMcp, setShowNewMcp] = useState(false)
  const [newMcpName, setNewMcpName] = useState('')
  const [newMcpTransport, setNewMcpTransport] = useState<'http' | 'sse'>('http')
  const [newMcpUrl, setNewMcpUrl] = useState('')
  const [newMcpAuth, setNewMcpAuth] = useState('')
  const [testingId, setTestingId] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<
    Record<string, { ok: boolean; message: string }>
  >({})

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

  return (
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
        <div className="space-y-2.5 rounded-xl border border-brand/30 bg-brand-soft/15 p-3.5">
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

      {servers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
          {t('settings.mcp.empty')}
        </div>
      ) : (
        <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
          {servers.map(srv => (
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
  )
}
