import { useTranslation } from 'react-i18next'
import { resolveManifestText } from '@/core/i18n'
import { usePluginStore } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import { openPluginTarget } from '../left-nav-model'

export function LeftSidebarPluginsView() {
  const { t, i18n } = useTranslation()
  const records = usePluginStore(state => state.records)
  const pluginList = Object.values(records)

  return (
    <div className="flex flex-1 flex-col justify-between p-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('rail.plugins')}
          </span>
          <span className="tabular-nums text-[11px] text-muted-foreground">
            {pluginList.length}
          </span>
        </div>

        {pluginList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-canvas/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
            {t('sidebar.noPlugins')}
          </div>
        ) : (
          <div className="space-y-1">
            {pluginList.map(record => (
              <button
                key={record.manifest.id}
                type="button"
                onClick={() => openPluginTarget(record.manifest.id)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors hover:bg-foreground/6"
              >
                <span className="truncate font-medium text-foreground">
                  {resolveManifestText(
                    record.manifest.nameI18n,
                    record.manifest.name,
                    i18n.language
                  )}
                </span>
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {record.status}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => useUIStore.getState().openPreferences('plugins')}
        className="w-full rounded-lg border border-border/70 bg-canvas/80 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
      >
        {t('sidebar.managePlugins')}
      </button>
    </div>
  )
}
