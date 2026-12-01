import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { PluginWindowSize } from '@/core/plugin-api'
import type { FloatingWindowRect } from '@/core/store/ui-store'
import {
  clampWindowRect,
  getWindowViewport,
} from '@/core/store/ui/window-geometry'

export type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

interface GestureState {
  pointerId: number
  startX: number
  startY: number
  origin: FloatingWindowRect
  edge: ResizeEdge | 'move'
  latest: FloatingWindowRect
  raf: number | null
}

function applyRect(el: HTMLElement, rect: FloatingWindowRect) {
  el.style.left = `${rect.x}px`
  el.style.top = `${rect.y}px`
  el.style.width = `${rect.width}px`
  el.style.height = `${rect.height}px`
}

function computeNextRect(
  gesture: GestureState,
  dx: number,
  dy: number,
  minSize: PluginWindowSize
): FloatingWindowRect {
  const { origin, edge } = gesture
  if (edge === 'move') {
    return { ...origin, x: origin.x + dx, y: origin.y + dy }
  }
  let { x, y, width, height } = origin
  if (edge.includes('e')) width = Math.max(minSize.width, origin.width + dx)
  if (edge.includes('s')) height = Math.max(minSize.height, origin.height + dy)
  if (edge.includes('w')) {
    width = Math.max(minSize.width, origin.width - dx)
    x = origin.x + (origin.width - width)
  }
  if (edge.includes('n')) {
    height = Math.max(minSize.height, origin.height - dy)
    y = origin.y + (origin.height - height)
  }
  return { x, y, width, height }
}

/**
 * Pointer-driven drag & resize for floating windows. Mutates DOM styles during
 * the gesture (no React re-render) and commits the clamped rect on release.
 */
export function useWindowGesture({
  rect,
  minSize,
  disabled,
  onCommit,
}: {
  rect: FloatingWindowRect
  minSize: PluginWindowSize
  disabled: boolean
  onCommit: (rect: FloatingWindowRect) => void
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<GestureState | null>(null)

  useEffect(() => {
    return () => {
      const raf = gestureRef.current?.raf
      if (raf != null) window.cancelAnimationFrame(raf)
    }
  }, [])

  const begin =
    (edge: ResizeEdge | 'move') => (event: ReactPointerEvent<HTMLElement>) => {
      if (disabled || event.button !== 0) return
      if (
        edge === 'move' &&
        (event.target as HTMLElement).closest('button, input, [data-no-drag]')
      ) {
        return
      }
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        origin: rect,
        edge,
        latest: rect,
        raf: null,
      }
      document.body.setAttribute(
        'data-window-gesture',
        edge === 'move' ? 'move' : 'resize'
      )
    }

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    gesture.latest = computeNextRect(
      gesture,
      event.clientX - gesture.startX,
      event.clientY - gesture.startY,
      minSize
    )
    if (gesture.raf != null) return
    gesture.raf = window.requestAnimationFrame(() => {
      gesture.raf = null
      if (frameRef.current) applyRect(frameRef.current, gesture.latest)
    })
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (gesture.raf != null) window.cancelAnimationFrame(gesture.raf)
    gestureRef.current = null
    document.body.removeAttribute('data-window-gesture')
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const moved =
      gesture.latest.x !== gesture.origin.x ||
      gesture.latest.y !== gesture.origin.y ||
      gesture.latest.width !== gesture.origin.width ||
      gesture.latest.height !== gesture.origin.height
    if (!moved) return
    const next = clampWindowRect(gesture.latest, minSize, getWindowViewport())
    if (frameRef.current) applyRect(frameRef.current, next)
    onCommit(next)
  }

  const gestureProps = (edge: ResizeEdge | 'move') => ({
    onPointerDown: begin(edge),
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
  })

  return { frameRef, gestureProps }
}
