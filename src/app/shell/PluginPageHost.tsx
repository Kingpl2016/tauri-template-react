import { Activity, Suspense, startTransition } from 'react'
import { useTranslation } from 'react-i18next'
import type { PluginPageTarget } from '@/core/plugin-api'
import { resolvePluginText } from '@/core/i18n'
import {
  PluginBoundary,
  PluginSlot,
  usePluginStore,
} from '@/core/plugin-runtime'
import { cn } from '@/shared/lib/utils'

interface PluginPageHostProps {
  target: PluginPageTarget
  slotFallback?: React.ReactNode
}

/**
 * Renders switchable named plugin pages (`app.ui.page`) for `main-content` or `right-sidebar`.
 * Falls back transparently to `<PluginSlot>` when no named page is registered.
 */
export function PluginPageHost({ target, slotFallback }: PluginPageHostProps) {
  const { t } = useTranslation()
  const pages = usePluginStore(state => state.pages[target])
  const activeKey = usePluginStore(state => state.activePageKeys[target])

  if (pages.length === 0) {
    return <PluginSlot name={target} fallback={slotFallback} />
  }

  const activePage = pages.find(page => page.key === activeKey) ?? pages[0]
  if (!activePage) {
    return <PluginSlot name={target} fallback={slotFallback} />
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {pages.length >= 2 && (
        <div
          role="tablist"
          className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-border/60 px-2"
        >
          {pages.map(page => {
            const isActive = page.key === activePage.key
            const Icon = page.icon
            return (
              <button
                key={page.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() =>
                  startTransition(() =>
                    usePluginStore.getState().setActivePageKey(target, page.key)
                  )
                }
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors',
                  isActive
                    ? 'bg-brand-soft font-medium text-brand'
                    : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                )}
              >
                {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">
                  {resolvePluginText(
                    t,
                    page.pluginId,
                    page.titleKey,
                    page.title
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {pages.map(page => {
          const isActive = page.key === activePage.key
          if (!isActive && !page.keepAlive) {
            return null
          }
          const PageComponent = page.component
          return (
            <Activity key={page.key} mode={isActive ? 'visible' : 'hidden'}>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <PluginBoundary pluginId={page.pluginId}>
                  <Suspense fallback={null}>
                    <PageComponent />
                  </Suspense>
                </PluginBoundary>
              </div>
            </Activity>
          )
        })}
      </div>
    </div>
  )
}
