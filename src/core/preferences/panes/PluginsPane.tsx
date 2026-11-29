import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { open } from '@tauri-apps/plugin-dialog'
import {
  FolderOpen,
  FolderPlus,
  RefreshCw,
  RotateCw,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  installExternalPlugin,
  refreshExternalPlugins,
  reloadPlugin,
  setPluginEnabled,
  uninstallExternalPlugin,
  usePluginStore,
} from '@/core/plugin-runtime'
import { notify } from '@/core/tauri/notifications'
import { commands } from '@/core/tauri/tauri-bindings'
import { SettingsSection } from '../shared/SettingsComponents'

export function PluginsPane() {
  const { t } = useTranslation()
  const records = usePluginStore(state => state.records)
  const appPaths = usePluginStore(state => state.appPaths)
  const [busy, setBusy] = useState(false)

  const pluginList = Object.values(records).sort((a, b) =>
    a.manifest.name.localeCompare(b.manifest.name)
  )

  const handleOpenPluginsDir = async () => {
    try {
      await commands.openPluginsDir()
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    }
  }

  const handleRefresh = async () => {
    setBusy(true)
    try {
      await refreshExternalPlugins()
    } finally {
      setBusy(false)
    }
  }

  const handleInstallFromFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: t('preferences.plugins.installFolder'),
      })
      if (!selected || typeof selected !== 'string') return

      setBusy(true)
      await installExternalPlugin(selected)
      void notify(t('preferences.plugins.installSuccess'), undefined, {
        type: 'success',
      })
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const handleToggle = async (pluginId: string, enabled: boolean) => {
    try {
      await setPluginEnabled(pluginId, enabled)
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    }
  }

  const handleReload = async (pluginId: string) => {
    try {
      await reloadPlugin(pluginId)
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    }
  }

  const handleUninstall = async (pluginId: string) => {
    try {
      await uninstallExternalPlugin(pluginId)
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      <SettingsSection title={t('preferences.plugins.directories')}>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenPluginsDir}
          >
            <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
            {t('preferences.plugins.openDir')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={handleInstallFromFolder}
          >
            <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
            {t('preferences.plugins.installFolder')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={handleRefresh}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {t('preferences.plugins.refresh')}
          </Button>
        </div>

        {appPaths && (
          <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {t('preferences.plugins.modeLabel')}
              </span>
              <Badge variant="secondary">
                {appPaths.is_portable
                  ? t('preferences.plugins.portableMode')
                  : t('preferences.plugins.systemMode')}
              </Badge>
            </div>
            <div className="truncate font-mono">
              plugins: {appPaths.plugins_dir}
            </div>
            <div className="truncate font-mono">
              config: {appPaths.config_dir}
            </div>
            <div className="truncate font-mono">data: {appPaths.data_dir}</div>
          </div>
        )}
      </SettingsSection>

      <SettingsSection title={t('preferences.plugins.installed')}>
        {pluginList.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            {t('preferences.plugins.empty')}
          </div>
        ) : (
          <div className="space-y-2.5">
            {pluginList.map(record => {
              const { manifest, status, source, runtime, readonly, error } =
                record
              const isEnabled = status !== 'disabled'

              return (
                <div
                  key={manifest.id}
                  className="flex flex-col gap-2 rounded-lg border p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-sm">
                          {manifest.name}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          v{manifest.version}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {source} / {runtime}
                        </Badge>
                        {status === 'error' && (
                          <Badge variant="destructive" className="text-[10px]">
                            error
                          </Badge>
                        )}
                      </div>
                      {manifest.description && (
                        <p className="text-xs text-muted-foreground">
                          {manifest.description}
                        </p>
                      )}
                      <p className="font-mono text-[11px] text-muted-foreground/80">
                        {manifest.id}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title={t('preferences.plugins.reload')}
                        onClick={() => handleReload(manifest.id)}
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </Button>
                      {source === 'external' && !readonly && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          title={t('preferences.plugins.uninstall')}
                          onClick={() => handleUninstall(manifest.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Switch
                        checked={isEnabled}
                        onCheckedChange={checked =>
                          handleToggle(manifest.id, checked)
                        }
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded bg-destructive/10 px-2.5 py-1.5 font-mono text-xs text-destructive">
                      {error}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </SettingsSection>
    </div>
  )
}
