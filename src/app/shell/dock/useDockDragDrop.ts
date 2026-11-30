import { useState, type DragEvent } from 'react'
import type { DockZone } from '@/core/plugin-api'
import { DOCK_VIEW_DND_MIME } from './types'

export function useDockDropZone(
  targetZone: DockZone,
  onDropView?: (pageKey: string, targetZone: DockZone) => void
) {
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!onDropView) return
    if (event.dataTransfer.types.includes(DOCK_VIEW_DND_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (!isDragOver) setIsDragOver(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null
    if (related && event.currentTarget.contains(related)) return
    if (isDragOver) setIsDragOver(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    setIsDragOver(false)
    if (!onDropView) return
    const raw = event.dataTransfer.getData(DOCK_VIEW_DND_MIME)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as { pageKey?: string; fromZone?: string }
      if (parsed.pageKey && parsed.fromZone !== targetZone) {
        event.preventDefault()
        onDropView(parsed.pageKey, targetZone)
      }
    } catch {
      // Ignore invalid drag payload
    }
  }

  const startDragView = (event: DragEvent<HTMLElement>, pageKey: string) => {
    event.dataTransfer.setData(
      DOCK_VIEW_DND_MIME,
      JSON.stringify({ pageKey, fromZone: targetZone })
    )
    event.dataTransfer.effectAllowed = 'move'
  }

  return {
    isDragOver,
    dropProps: {
      onDragOver: handleDragOver,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    },
    startDragView,
  }
}
