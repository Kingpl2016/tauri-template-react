import { Suspense, useEffect } from 'react'
import type { SlotContribution, SlotName } from '@/core/plugin-api'
import { PluginBoundary } from './PluginBoundary'
import { activateForSlot } from './lifecycle'
import { usePluginStore } from './plugin-store'

const EMPTY_SLOTS: SlotContribution[] = []

interface PluginSlotProps {
  name: SlotName
  fallback?: React.ReactNode
  slotProps?: Record<string, unknown>
  excludeKeys?: readonly string[]
}

export function PluginSlot({
  name,
  fallback = null,
  slotProps,
  excludeKeys,
}: PluginSlotProps) {
  const items = usePluginStore(state => state.slots[name] ?? EMPTY_SLOTS)
  const visibleItems =
    excludeKeys && excludeKeys.length > 0
      ? items.filter(item => !excludeKeys.includes(item.key))
      : items

  useEffect(() => {
    void activateForSlot(name)
  }, [name])

  if (visibleItems.length === 0) {
    return <>{fallback}</>
  }

  return (
    <>
      {visibleItems.map(({ key, pluginId, component: Component }) => (
        <PluginBoundary key={key} pluginId={pluginId}>
          <Suspense fallback={null}>
            <Component {...slotProps} />
          </Suspense>
        </PluginBoundary>
      ))}
    </>
  )
}
