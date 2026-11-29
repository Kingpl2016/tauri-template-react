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
}

export function PluginSlot({
  name,
  fallback = null,
  slotProps,
}: PluginSlotProps) {
  const items = usePluginStore(state => state.slots[name] ?? EMPTY_SLOTS)

  useEffect(() => {
    void activateForSlot(name)
  }, [name])

  if (items.length === 0) {
    return <>{fallback}</>
  }

  return (
    <>
      {items.map(({ key, pluginId, component: Component }) => (
        <PluginBoundary key={key} pluginId={pluginId}>
          <Suspense fallback={null}>
            <Component {...slotProps} />
          </Suspense>
        </PluginBoundary>
      ))}
    </>
  )
}
