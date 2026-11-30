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
import { resolveManifestText } from '@/core/i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/shared/lib/utils'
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
  const { t, i18n } = useTranslation()
  const records = usePluginStore(state => state.records)
  const appPaths = usePluginStore(state => state.appPaths)
  const [busy, setBusy] = useState(false)
  const [busyPluginIds, setBusyPluginIds] = useState<Record<string, boolean>>(
    {}
  )

  const pluginList = Object.values(records).sort((a, b) =>
    a.manifest.name.localeCompare(b.manifest.name)
  )

  const runSafe = async (task: () => Promise<void>) => {
    try {
      await task()
    } catch (error) {
      void notify(String(error), undefined, { type: 'error' })
    }
  }

  const runPluginAction = async (
    pluginId: string,
    task: () => Promise<void>
  ) => {
    if (busyPluginIds[pluginId]) return
    setBusyPluginIds(prev => ({ ...prev, [pluginId]: true }))
    try {
      await runSafe(task)
    } finally {
      setBusyPluginIds(prev => ({ ...prev, [pluginId]: false }))
    }
  }

  const handleOpenPluginsDir = () =>
    runSafe(() => commands.openPluginsDir().then(() => undefined))

  const handleRefresh = async () => {
    setBusy(true)
    try {
      await refreshExternalPlugins()
    } finally {
      setBusy(false)
    }
  }

  const handleInstallFromFolder = () =>
    runSafe(async () => {
      const selected = await open({
        directory: true,
        multiple: false,
        title: t('preferences.plugins.installFolder'),
      })
      if (!selected || typeof selected !== 'string') return

      setBusy(true)
      try {
        await installExternalPlugin(selected)
        void notify(t('preferences.plugins.installSuccess'), undefined, {
          type: 'success',
        })
      } finally {
        setBusy(false)
      }
    })

  const handleToggle = (pluginId: string, enabled: boolean) =>
    runPluginAction(pluginId, () => setPluginEnabled(pluginId, enabled))

  const handleReload = (pluginId: string) =>
    runPluginAction(pluginId, () => reloadPlugin(pluginId))

  const handleUninstall = (pluginId: string) =>
    runPluginAction(pluginId, () => uninstallExternalPlugin(pluginId))

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsSection
        title={t('preferences.plugins.directories')}
        action={
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={handleOpenPluginsDir}
            >
              <FolderOpen className="mr-1 h-3 w-3" />
              {t('preferences.plugins.openDir')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={busy}
              onClick={handleInstallFromFolder}
            >
              <FolderPlus className="mr-1 h-3 w-3" />
              {t('preferences.plugins.installFolder')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={busy}
              title={t('preferences.plugins.refresh')}
              onClick={handleRefresh}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      >
        {appPaths ? (
          <div className="space-y-1.5 p-3.5 text-xs text-muted-foreground">
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="font-medium text-foreground">
                {t('preferences.plugins.modeLabel')}
              </span>
              <Badge variant="secondary" className="text-[10px]">
                {appPaths.is_portable
                  ? t('preferences.plugins.portableMode')
                  : t('preferences.plugins.systemMode')}
              </Badge>
            </div>
            <div className="truncate font-mono text-[11px]">
              plugins: {appPaths.plugins_dir}
            </div>
            <div className="truncate font-mono text-[11px]">
              skills: {appPaths.skills_dir}
            </div>
            <div className="truncate font-mono text-[11px]">
              config: {appPaths.config_dir}
            </div>
            <div className="truncate font-mono text-[11px]">
              data: {appPaths.data_dir}
            </div>
          </div>
        ) : (
          <div className="p-3.5 text-xs text-muted-foreground">
            {t('preferences.plugins.empty')}
          </div>
        )}
      </SettingsSection>

      <SettingsSection title={t('preferences.plugins.installed')}>
        {pluginList.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            {t('preferences.plugins.empty')}
          </div>
        ) : (
          pluginList.map(record => {
            const { manifest, status, source, runtime, readonly, error } =
              record
            const isEnabled = status !== 'disabled'
            const displayName = resolveManifestText(
              manifest.nameI18n,
              manifest.name,
              i18n.language
            )
            const displayDesc = manifest.description
              ? resolveManifestText(
                  manifest.descriptionI18n,
                  manifest.description,
                  i18n.language
                )
              : undefined

            return (
              <div key={manifest.id} className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full',
                          status === 'error'
                            ? 'bg-destructive'
                            : isEnabled
                              ? 'bg-emerald-500'
                              : 'bg-muted-foreground/40'
                        )}
                      />
                      <span className="text-xs font-semibold text-foreground">
                        {displayName}
                      </span>
                      <Badge variant="outline" className="h-4 text-[10px]">
                        v{manifest.version}
                      </Badge>
                      <Badge variant="secondary" className="h-4 text-[10px]">
                        {source} / {runtime}
                      </Badge>
                    </div>
                    {displayDesc && (
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        {displayDesc}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={Boolean(busyPluginIds[manifest.id])}
                      title={t('preferences.plugins.reload')}
                      onClick={() => void handleReload(manifest.id)}
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </Button>
                    {source === 'external' && !readonly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        disabled={Boolean(busyPluginIds[manifest.id])}
                        title={t('preferences.plugins.uninstall')}
                        onClick={() => void handleUninstall(manifest.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Switch
                      checked={isEnabled}
                      disabled={Boolean(busyPluginIds[manifest.id])}
                      onCheckedChange={checked =>
                        void handleToggle(manifest.id, checked)
                      }
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-md bg-destructive/10 px-2.5 py-1.5 font-mono text-[11px] text-destructive">
                    {error}
                  </div>
                )}
              </div>
            )
          })
        )}
      </SettingsSection>
    </div>
  )
}
