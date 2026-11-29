import { Suspense } from 'react'
import { Command, Layers, Puzzle, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/shared/lib/utils'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import {
  PluginBoundary,
  PluginSlot,
  usePluginStore,
} from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'

interface LeftSideBarProps {
  children?: React.ReactNode
  className?: string
}

function LeftSidebarWorkspaceFallback() {
  const { t } = useTranslation()
  const platform = usePlatform()
  const pluginCount = usePluginStore(state => Object.keys(state.records).length)

  return (
    <div className="flex flex-1 flex-col justify-between p-3">
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('sidebar.workspaceSection')}
          </div>
          <button
            type="button"
            onClick={() => useUIStore.getState().setCommandPaletteOpen(true)}
            className="flex w-full items-center justify-between rounded-lg bg-foreground/6 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/10"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-brand" />
              {t('sidebar.overviewItem')}
            </span>
            <Kbd className="h-4 px-1 text-[10px]">
              {formatShortcut(platform, 'K')}
            </Kbd>
          </button>
          <button
            type="button"
            onClick={() => useUIStore.getState().setActivitySection('plugins')}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Puzzle className="h-3.5 w-3.5" />
              {t('sidebar.pluginsItem')}
            </span>
            <span className="tabular-nums text-[11px]">{pluginCount}</span>
          </button>
          <button
            type="button"
            onClick={() => useUIStore.getState().toggleCanvasStyle()}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5" />
              {t('sidebar.toggleCanvasItem')}
            </span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border/70 bg-canvas/70 p-2.5 text-[11px] text-muted-foreground">
        <div className="font-medium text-foreground">
          {t('sidebar.slotHintTitle')}
        </div>
        <p className="mt-0.5 leading-relaxed">{t('sidebar.slotHintDesc')}</p>
      </div>
    </div>
  )
}

function LeftSidebarPluginsView() {
  const { t } = useTranslation()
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
              <div
                key={record.manifest.id}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-foreground/6"
              >
                <span className="truncate font-medium text-foreground">
                  {record.manifest.name}
                </span>
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {record.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => useUIStore.getState().setPreferencesOpen(true)}
        className="w-full rounded-lg border border-border/70 bg-canvas/80 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
      >
        {t('sidebar.managePlugins')}
      </button>
    </div>
  )
}

function LeftSidebarShortcutsView() {
  const { t } = useTranslation()
  const platform = usePlatform()

  const shortcutItems = [
    { labelKey: 'commandPalette.title', combo: formatShortcut(platform, 'K') },
    {
      labelKey: 'titlebar.showLeftSidebar',
      combo: formatShortcut(platform, '1'),
    },
    {
      labelKey: 'titlebar.showRightSidebar',
      combo: formatShortcut(platform, '2'),
    },
    {
      labelKey: 'titlebar.enterFocusMode',
      combo: formatShortcut(platform, '\\'),
    },
    { labelKey: 'titlebar.settings', combo: formatShortcut(platform, ',') },
  ]

  return (
    <div className="flex flex-1 flex-col justify-between p-3">
      <div className="space-y-2">
        <div className="px-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('rail.shortcuts')}
        </div>
        <div className="space-y-1">
          {shortcutItems.map(item => (
            <div
              key={item.labelKey}
              className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs"
            >
              <span className="truncate text-muted-foreground">
                {t(item.labelKey)}
              </span>
              <Kbd className="h-5 shrink-0 px-1.5 text-[10px]">
                {item.combo}
              </Kbd>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => useUIStore.getState().setCommandPaletteOpen(true)}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border/70 bg-canvas/80 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
      >
        <Command className="h-3.5 w-3.5" />
        {t('commandPalette.title')}
      </button>
    </div>
  )
}

export function LeftSideBar({ children, className }: LeftSideBarProps) {
  const activitySection = useUIStore(state => state.activitySection)
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const activityItems = usePluginStore(state => state.activityItems)
  const isFloating = canvasStyle === 'floating' && !focusMode

  const activePluginActivity = activitySection.startsWith('plugin:')
    ? activityItems.find(item => `plugin:${item.key}` === activitySection)
    : undefined
  const PluginSidebarView = activePluginActivity?.sidebarComponent

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden bg-shell',
        !isFloating && 'border-r border-border/60',
        className
      )}
    >
      {children ?? (
        <>
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col overflow-y-auto',
              activitySection !== 'workspace' && 'hidden'
            )}
          >
            <PluginSlot
              name="left-sidebar"
              fallback={<LeftSidebarWorkspaceFallback />}
            />
          </div>
          {activitySection === 'plugins' && <LeftSidebarPluginsView />}
          {activitySection === 'shortcuts' && <LeftSidebarShortcutsView />}
          {activePluginActivity && PluginSidebarView && (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <PluginBoundary
                key={activePluginActivity.key}
                pluginId={activePluginActivity.pluginId}
              >
                <Suspense fallback={null}>
                  <PluginSidebarView />
                </Suspense>
              </PluginBoundary>
            </div>
          )}
        </>
      )}
    </div>
  )
}
