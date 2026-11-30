import { Suspense } from 'react'
import { PanelBottom, PanelRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { PluginBoundary } from '@/core/plugin-runtime'
import { useUIStore } from '@/core/store/ui-store'
import type { RoutedDockItem } from '../view-routing'

export function DockedLeftViewsList({
  dockedLeftViews,
}: {
  dockedLeftViews: readonly RoutedDockItem[]
}) {
  const { t } = useTranslation()
  if (dockedLeftViews.length === 0) return null

  return (
    <div className="space-y-2 border-t border-border/60 p-2">
      {dockedLeftViews.map(item => {
        const ViewComponent = item.component
        const title =
          item.isBuiltin && item.titleKey
            ? t(item.titleKey)
            : resolvePluginText(t, item.pluginId, item.titleKey, item.title)
        return (
          <section
            key={item.key}
            data-docked-left-view={item.key}
            className="flex min-h-[200px] flex-col overflow-hidden rounded-lg border border-border/70 bg-canvas/80"
          >
            <div className="flex h-7 shrink-0 items-center justify-between gap-1 border-b border-border/60 bg-shell/50 px-2 text-[11px]">
              <span className="truncate font-medium text-foreground">
                {title}
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  title={t('layout.moveToRightDock')}
                  aria-label={t('layout.moveToRightDock')}
                  onClick={() =>
                    useUIStore
                      .getState()
                      .moveViewToZone(item.key, 'right-sidebar')
                  }
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <PanelRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={t('layout.moveToBottomPanel')}
                  aria-label={t('layout.moveToBottomPanel')}
                  onClick={() =>
                    useUIStore
                      .getState()
                      .moveViewToZone(item.key, 'bottom-panel')
                  }
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <PanelBottom className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {item.isBuiltin ? (
                <Suspense fallback={null}>
                  <ViewComponent />
                </Suspense>
              ) : (
                <PluginBoundary pluginId={item.pluginId}>
                  <Suspense fallback={null}>
                    <ViewComponent />
                  </Suspense>
                </PluginBoundary>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
