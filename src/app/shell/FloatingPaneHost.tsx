import { Suspense, useState } from 'react'
import { PanelRight, Puzzle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolvePluginText } from '@/core/i18n'
import { PluginBoundary, usePluginStore } from '@/core/plugin-runtime'
import { type FloatingWindowRect, useUIStore } from '@/core/store/ui-store'
import {
  clampWindowRect,
  computeInitialWindowRect,
  getMaximizedWindowRect,
  getWindowViewport,
} from '@/core/store/ui/window-geometry'
import { FloatingWindowFrame } from './floating-window/FloatingWindowFrame'
import { buildAllDockItems } from './view-routing'

const POPOUT_DEFAULT_SIZE = { width: 540, height: 580 }
const POPOUT_MIN_SIZE = { width: 320, height: 260 }

/**
 * Renders dock panels popped out into non-modal floating windows.
 */
export function FloatingPaneHost() {
  const floatingKeys = useUIStore(state => state.floatingModalPageKeys)

  if (floatingKeys.length === 0) {
    return null
  }

  return <FloatingPaneHostInner floatingKeys={floatingKeys} />
}

function FloatingPaneHostInner({
  floatingKeys,
}: {
  floatingKeys: readonly string[]
}) {
  const { t } = useTranslation()
  const rightPages = usePluginStore(state => state.pages['right-sidebar'])
  const bottomPages = usePluginStore(state => state.pages['bottom-panel'])
  const viewLocations = useUIStore(state => state.viewLocations)
  const storedRects = useUIStore(state => state.floatingWindowRects)
  const [maximizedKeys, setMaximizedKeys] = useState<Record<string, boolean>>(
    {}
  )
  const [zByKey, setZByKey] = useState<Record<string, number>>({})
  const [localRects, setLocalRects] = useState<
    Record<string, FloatingWindowRect>
  >({})

  const allItems = buildAllDockItems(rightPages, bottomPages, viewLocations)
  const itemMap = new Map(allItems.map(item => [item.key, item]))
  const viewport = getWindowViewport()

  const bringToFront = (pageKey: string) => {
    setZByKey(prev => {
      const currentTop = Object.values(prev).reduce(
        (max, value) => Math.max(max, value),
        floatingKeys.length
      )
      if (prev[pageKey] === currentTop) return prev
      return { ...prev, [pageKey]: currentTop + 1 }
    })
  }

  const effectiveZs = floatingKeys.map((key, idx) => zByKey[key] ?? idx + 1)
  const topZ = effectiveZs.reduce((max, value) => Math.max(max, value), 0)

  return (
    <>
      {floatingKeys.map((pageKey, index) => {
        const item = itemMap.get(pageKey)
        if (!item) return null
        const Component = item.component
        const Icon = item.icon ?? Puzzle
        const storageKey = `popout:${pageKey}`
        const maximized = Boolean(maximizedKeys[pageKey])
        const remembered = localRects[pageKey] ?? storedRects[storageKey]
        const baseRect = remembered
          ? clampWindowRect(remembered, POPOUT_MIN_SIZE, viewport)
          : computeInitialWindowRect(
              POPOUT_DEFAULT_SIZE,
              POPOUT_MIN_SIZE,
              'center',
              viewport,
              index
            )
        const rect = maximized ? getMaximizedWindowRect(viewport) : baseRect
        const zOrder = zByKey[pageKey] ?? index + 1
        const title =
          item.isBuiltin && item.titleKey
            ? t(item.titleKey)
            : resolvePluginText(t, item.pluginId, item.titleKey, item.title)

        return (
          <FloatingWindowFrame
            key={pageKey}
            windowKey={storageKey}
            title={title}
            icon={Icon}
            rect={rect}
            zIndex={50 + zOrder}
            maximized={maximized}
            active={zOrder === topZ}
            minSize={POPOUT_MIN_SIZE}
            extraActions={
              <button
                type="button"
                onClick={() => {
                  useUIStore.getState().closeFloatingPane(pageKey)
                  useUIStore.getState().moveViewToZone(pageKey, 'right-sidebar')
                }}
                title={t('dock.dockBackRight')}
                aria-label={t('dock.dockBackRight')}
                className="flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
              >
                <PanelRight className="h-3 w-3" />
                <span className="hidden sm:inline">
                  {t('dock.dockBackShort')}
                </span>
              </button>
            }
            onFocus={() => bringToFront(pageKey)}
            onClose={() => useUIStore.getState().closeFloatingPane(pageKey)}
            onToggleMaximize={() =>
              setMaximizedKeys(prev => ({
                ...prev,
                [pageKey]: !prev[pageKey],
              }))
            }
            onCommitRect={nextRect => {
              setLocalRects(prev => ({ ...prev, [pageKey]: nextRect }))
              useUIStore.getState().setFloatingWindowRect(storageKey, nextRect)
            }}
          >
            {item.isBuiltin ? (
              <Suspense fallback={null}>
                <Component instanceId={`floating-${pageKey}`} />
              </Suspense>
            ) : (
              <PluginBoundary pluginId={item.pluginId}>
                <Suspense fallback={null}>
                  <Component instanceId={`floating-${pageKey}`} />
                </Suspense>
              </PluginBoundary>
            )}
          </FloatingWindowFrame>
        )
      })}
    </>
  )
}
